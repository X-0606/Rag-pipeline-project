import express from "express"

import cors from "cors"

import router from "./router/servicerouter.js";
import userRouter from "./router/userLogin.js";

import session from 'express-session'

import { PgSessionStore, SESSION_MAX_AGE_MS, cleanupExpiredSessionData, setupSessionStorage } from "./db/sessionStore.js";

const app = express();

await setupSessionStorage();

app.use(express.json());

app.use(cors(
    {
        origin:"http://127.0.0.1:5501",
        credentials:true
    }
));

app.use(session({
  secret: "your-secret",
  store: new PgSessionStore(),
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: { 
    secure: false,
    sameSite: "lax",
    httpOnly: true,
    maxAge: SESSION_MAX_AGE_MS
  }
}));

setInterval(cleanupExpiredSessionData, 1000 * 60 * 60).unref();

app.use("/api", userRouter);
app.use("/api", router);

app.listen(3000,(req,res)=>{
    console.log("listening on 3000 port")
})
