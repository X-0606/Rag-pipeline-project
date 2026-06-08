import express from "express"

import cors from "cors"

import router from "./router/servicerouter.js";

import session from 'express-session'

const app = express();

app.use(express.json());

app.use(cors(
    {
        origin:"http://127.0.0.1:5500",
        credentials:true
    }
));

app.use(session({
  secret: "your-secret",
  resave: false,
  saveUninitialized: true,
  cookie: { 
    secure: false,
    sameSite: "lax",
    httpOnly: true,
    maxAge: 1000 * 60 * 60 * 24 
  }
}));

app.use("/api", router);

app.listen(3000,(req,res)=>{
    console.log("listening on 3000 port")
})