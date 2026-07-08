import multer, { memoryStorage } from "multer";

import { extractTextFromBuffer } from "../services/pdfService.js";

import { processAndStoreText, searchAndGenerateAnswer } from "../services/aiService.js";

import { Router } from 'express';

import { verifyToken } from "../middleware/authmiddleware.js";
import pool from "../db/db.js";

const router = Router();

const upload = multer({
  storage: memoryStorage(),
  fileFilter: (req,file,cb)=>{
      if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed!'), false);
    }
  },
  limits: { fileSize: 3 * 1024 * 1024 } // 3 MB limit
});


router.get("/my-documents",verifyToken,async (req,res) => {
     
  try{
       
       const userId = req.user.id;

       const queryResult = await pool.query(`SELECT id , filename 
        from documents where user_id=$1
        order by created_at desc
        `,[userId]);

        res.json({result:queryResult.rows});


  }
  catch(error){
        res.status(500).json("Internal server error while fetching /my-documents");
  }

  
})


router.post("/upload",verifyToken,upload.single("pdfFile"),async (req,res)=>{
       try{
    
    const userId = req.user.id;

    const file = req.file;
     if(!file){
      return res.status(400).send("No file uploaded");
     }

     const fileName = req.file.originalname;

    const pdfrawText = await extractTextFromBuffer(file.buffer);

    const queryResult = await pool.query(
      `INSERT INTO documents(user_id,filename) values ($1,$2) returning id`,
      [userId,fileName]
    );
    

    await processAndStoreText(pdfrawText,queryResult.rows[0].id);

     res.status(200).json({
      message: "PDF successfully indexed.",
      document: { id: queryResult.rows[0].id, filename: fileName }
    });

    }
       catch(error){
          console.log(error.message)
          res.status(500).json("Failed to process pdf");
       }
})

router.get("/status", verifyToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(
      "SELECT EXISTS (SELECT 1 FROM documents WHERE user_id = $1) AS has_document",
      [userId]
    );

    res.status(200).json({ hasDocument: result.rows[0]?.has_document === true });
  } catch (error) {
    console.error("Status error:", error.message);
    res.status(500).json({ error: "Internal server error: " + error.message });
  }
});


router.post("/query", verifyToken,async (req, res) => {
  try {
    const { query,document_id } = req.body;
    if (!query) return res.status(400).send("Query is required");
    if (!document_id) return res.status(400).send("Document id is required");

    const userId=req.user.id;

    const answer = await searchAndGenerateAnswer(query,document_id,userId);

    res.status(200).json({ answer });
  } catch (error) {
    console.error("Query error:", error.message);
    res.status(500).json({ error: "Internal server error: " + error.message });
  }
});

router.delete("/delete",verifyToken,async (req,res) => {
           
      try{
        
        const userId = req.user.id;
        const documentId = req.body.document_id || req.body.documentId;

        if (!documentId) {
          return res.status(400).json({ error: "Document id is required" });
        }

        const result = await pool.query(
          "DELETE FROM documents WHERE id=$1 AND user_id=$2 RETURNING id",
          [documentId,userId]
        );

        if (result.rowCount === 0) {
          return res.status(404).json({ error: "Document not found" });
        }

        res.status(200).json({ message: "Document deleted", document_id: result.rows[0].id });

      }
      catch(err){
          res.status(500).json({error:"Internal server error: "+err.message});
      }
        

  
});

export default router
