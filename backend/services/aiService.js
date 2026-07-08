import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import 'dotenv/config';
import pgvector from 'pgvector';

const EMBED_URL = "https://router.huggingface.co/hf-inference/models/sentence-transformers/all-MiniLM-L6-v2/pipeline/feature-extraction";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
import pool from "../db/db.js";



// --- PHASE 1: INGESTION ---
export async function processAndStoreText(rawText,document_id) {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 512,
    chunkOverlap: 100,
  });

  console.log(document_id);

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

 return await storeInVectorDb(chunks,embeddings,document_id);


}

async function storeInVectorDb(chunks,embeddings,document_id) {

//   CREATE TABLE IF NOT EXISTS document_chunks (
//   id bigserial PRIMARY KEY,
//   document_id uuid REFERENCES documents(id) ON DELETE CASCADE NOT NULL,
//   text_chunk text NOT NULL,
//   embedding vector(384),
//   created_at timestamptz NOT NULL DEFAULT now()
// );

  try{
    for(let i=0;i<chunks.length;i++){
    await pool.query(`INSERT INTO document_chunks(document_id,text_chunk,embedding) values ($1,$2,$3)`,
      [document_id,chunks[i],pgvector.toSql(embeddings[i])]);
    }
    return 0;
  }
  catch(err){
      throw new Error(`Database insertion failed:${err.message}`);
  }

  }

// --- PHASE 2: SEARCH ---
export async function searchAndGenerateAnswer(userQuery,document_id,userId) {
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

  const top5Chunks=await pool.query(`SELECT dc.text_chunk, dc.embedding
    from document_chunks dc
    join documents d on d.id = dc.document_id
    where dc.document_id = $1 and d.user_id = $2
    order by dc.embedding <=> $3
    limit 5`,[document_id,userId,pgvector.toSql(userEmbedding)]);

    // console.log(top5Chunks);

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
