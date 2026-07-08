import { Router } from "express";
import pool from "../db/db.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import 'dotenv/config';

const router = Router();

router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ err: "Neither of the fields should be empty" });
        }

        const searchQuery = await pool.query(`SELECT * from users where email=$1`, [email]);

        if (searchQuery.rows.length === 0) {
            return res.status(401).json({ err: "User not found" });
        }

        const user = searchQuery.rows[0];

      
        const isPasswordMatch = await bcrypt.compare(password, user.password_hash);
        
        if (!isPasswordMatch) {
            return res.status(401).json({ err: "Incorrect password" });
        }

        // sign webtoken
        const token = jwt.sign(
            { id: user.id, role: 'user', email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        return res.json({
            token,
            role: 'user',
            user: { id: user.id, name: user.username }
        });

    } catch (error) {
        return res.status(500).json({ err: error.message });
    }
});


router.post("/register",async (req,res) => {
    

    try {

        // get name , email , password from req.body

        const {username,email,password}=req.body;

        if (!email || !password||!username) {
            return res.status(400).json({ err: "Neither of the fields should be empty" });
        }

         const searchQuery = await pool.query("SELECT * from users where email=$1", [email]);

         if(searchQuery.rows.length!==0){
            return res.status(401).json({err:"Email id already registered"});
         }
         
         // hash with 10 rounds of salt
         const hashedPassword = await bcrypt.hash(password, 10);

        const queryRes = await pool.query(`INSERT INTO users(email,username,password_hash) values ($1,$2,$3) returning id,email,username`,[email,username,hashedPassword]);
        const user = queryRes.rows[0];


         const token = jwt.sign(
            { id: user.id, role: 'user', email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        return res.json({
            token,
            role: 'user',
            user: { id: user.id, name: user.username }
        });


        
    } catch (error) {

        return res.status(500).json({err:error.message});
        
    }


    
})

export default router;
