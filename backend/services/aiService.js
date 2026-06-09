import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import 'dotenv/config';
import pgvector from 'pgvector';

// Use the SAME Serverless Inference API base for both calls
const EMBED_URL = "https://router.huggingface.co/hf-inference/models/sentence-transformers/all-MiniLM-L6-v2/pipeline/feature-extraction";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
import pool from "../db/db.js";



// --- PHASE 1: INGESTION ---
export async function processAndStoreText(rawText,sessionId) {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 512,
    chunkOverlap: 100,
  });

  console.log(sessionId);

  const docs = await splitter.createDocuments([rawText]);
  const chunks = docs.map(d => d.pageContent);

  // fetch 

  const res = await fetch(EMBED_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.HF_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ inputs: chunks }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Embedding API Error: ${err}`);
  }


  const embeddings = await res.json();

  console.log(embeddings[0].length);

 // fetch

  if (!Array.isArray(embeddings) || embeddings.length !== chunks.length) {
    throw new Error(`Unexpected embedding response shape: ${JSON.stringify(embeddings).slice(0, 200)}`);
  }

  await storeInVectorDb(chunks,embeddings,sessionId);


}

async function storeInVectorDb(chunks,embeddings,sessionId) {

  try{
    for(let i=0;i<chunks.length;i++){
    const result = await pool.query(`INSERT INTO document_chunks (session_id,text_chunk,embedding,expires_at) VALUES ($1,$2,$3,now() + interval '1 day') RETURNING *`,
      [sessionId,chunks[i],pgvector.toSql(embeddings[i])]);
    }
  }
  catch(err){
      throw new Error(`Database insertion failed:${err.message}`);
  }

  }

// --- PHASE 2: SEARCH ---
export async function searchAndGenerateAnswer(userQuery,sessionID) {
  const res = await fetch(EMBED_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.HF_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ inputs: [userQuery] }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Query Embedding Error: ${err}`);
  }

  const json = await res.json();
  const userEmbedding = json[0];

  const top5Chunks=await pool.query(`SELECT text_chunk,embedding from document_chunks
    where session_id= $1
    order by embedding <=> $2
    limit 5`,[sessionID,pgvector.toSql(userEmbedding)]);

    console.log(top5Chunks);

  return finalLLMans(top5Chunks.rows, userQuery);
}

// --- PHASE 3: GENERATION ---
export async function finalLLMans(topChunks, userQuery) {

const context = topChunks.map(chunk=>chunk.text_chunk).join("\n\n");

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: `You are a helpful assistant. Answer using ONLY the provided context. If the answer isn't in the context, say so.
         - The context may contain multiple sections — synthesize them into one complete answer
         - If a numbered list or steps are split across sections, combine them in order
         - Only say "not in the document" if truly absent after checking all sections
          `,

        },
        {
          role: "user",
          content: `Context:\n${context}\n\nQuestion: ${userQuery}`,
        },
      ],
      max_tokens: 400,
      temperature: 0.3,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`LLM API Error: ${err}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}
