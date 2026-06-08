import express from "express"

import cors from "cors"

import router from "./router/servicerouter.js";

const app = express();

app.use(express.json());

app.use(cors());

app.use("/api", router);


app.listen(3000,(req,res)=>{
    console.log("listening on 3000 port")
})

app.get("/",(req,res)=>{
    let id=req.sessionID;

})