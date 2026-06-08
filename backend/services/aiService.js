import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import 'dotenv/config';

// Use the SAME Serverless Inference API base for both calls
const EMBED_URL = "https://router.huggingface.co/hf-inference/models/sentence-transformers/all-MiniLM-L6-v2/pipeline/feature-extraction";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
import pool from "../db/db.js";

const memoryDB = [];

function cosine(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}



// --- PHASE 1: INGESTION ---
export async function processAndStoreText(rawText,sessionId) {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 512,
    chunkOverlap: 100,
  });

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

 // fetch

  if (!Array.isArray(embeddings) || embeddings.length !== chunks.length) {
    throw new Error(`Unexpected embedding response shape: ${JSON.stringify(embeddings).slice(0, 200)}`);
  }

  try{
    const result = await pool.query(`INSERT INTO document_chunks (session_id,text_chunk,embedding) VALUES ($1,$2,$3) RETURNING *`,
      [sessionId,chunks[0],pgvector.toSql(embeddings[0])]
    );

  }
  catch(err){
      res.status(500).json({ error: err.message });
  }



  for (let i = 0; i < chunks.length; i++) {
    memoryDB.push({
      real_text: chunks[i],
      embedding: embeddings[i],
    });
  }
}

// --- PHASE 2: SEARCH ---
export async function searchAndGenerateAnswer(userQuery) {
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

  const scores = memoryDB.map((item, index) => ({
    index,
    score: cosine(item.embedding, userEmbedding),
  }));

  scores.sort((a, b) => b.score - a.score);
  const top3 = scores.slice(0, 8);

   for(let i=0;i<top3.length;i++){
    console.log(memoryDB[top3[i].index].real_text);
   }

  return finalLLMans(top3, userQuery);
}

// --- PHASE 3: GENERATION ---
export async function finalLLMans(topChunks, userQuery) {
  const context = topChunks
    .map(c => memoryDB[c.index].real_text)
    .join("\n\n---\n\n");

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",   // free, fast, reliable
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