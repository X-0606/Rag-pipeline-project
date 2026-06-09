import multer, { memoryStorage } from "multer";

import { extractTextFromBuffer } from "../services/pdfService.js";

import { processAndStoreText, searchAndGenerateAnswer } from "../services/aiService.js";

import { extendDocumentSession, hasActiveDocumentSession } from "../db/sessionStore.js";

import { Router } from 'express';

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

router.post("/upload",upload.single("pdfFile"),async (req,res)=>{
       try{
    const file = req.file
     if(!file){
      return res.status(400).send("No file uploaded")
     }

     const sessionId= req.sessionID


    const pdfrawText = await extractTextFromBuffer(file.buffer);
    

    await processAndStoreText(pdfrawText,sessionId);
    req.session.hasDocument = true;
    await extendDocumentSession(sessionId);

     res.status(200).json({ message: "PDF successfully indexed into RAM!" });

    }
       catch(error){
          console.log(error.message)
          res.status(500).json("Failed to process pdf");
       }
})

router.get("/status", async (req, res) => {
  try {
    if (!req.session.hasDocument || !(await hasActiveDocumentSession(req.sessionID))) {
      return res.status(200).json({ hasDocument: false });
    }

    await extendDocumentSession(req.sessionID);
    res.status(200).json({ hasDocument: true });
  } catch (error) {
    console.error("Status error:", error.message);
    res.status(500).json({ error: "Internal server error: " + error.message });
  }
});


router.post("/query", async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) return res.status(400).send("Query is required");

    const sessionID=req.sessionID;

    if (!(await hasActiveDocumentSession(sessionID))) {
      return res.status(400).json({ error: "Upload a PDF before asking questions." });
    }

    await extendDocumentSession(sessionID);

    console.log(sessionID)

    const answer = await searchAndGenerateAnswer(query,sessionID);

    res.status(200).json({ answer });
  } catch (error) {
    console.error("Query error:", error.message);
    res.status(500).json({ error: "Internal server error: " + error.message });
  }
});

export default router
