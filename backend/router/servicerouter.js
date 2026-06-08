import multer, { memoryStorage } from "multer";

import { extractTextFromBuffer } from "../services/pdfService.js";

import { processAndStoreText, searchAndGenerateAnswer } from "../services/aiService.js";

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

     console.log("reached here");

    const pdfrawText = await extractTextFromBuffer(file.buffer);

    console.log("completed text extract");

    

    await processAndStoreText(pdfrawText,sessionId);

      console.log("completed process and store");

     res.status(200).json({ message: "PDF successfully indexed into RAM!" });

    }
       catch(error){
          console.log(error.message)
          res.status(500).json("Failed to process pdf");
       }
})


router.post("/query", async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) return res.status(400).send("Query is required");

    const sessionID=req.sessionID;

    console.log(sessionID)

    const answer = await searchAndGenerateAnswer(query,sessionID);

    res.status(200).json({ answer });
  } catch (error) {
    console.error("Query error:", error.message);
    res.status(500).json({ error: "Internal server error: " + error.message });
  }
});

export default router

