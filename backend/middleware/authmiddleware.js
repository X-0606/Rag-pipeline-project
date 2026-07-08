import jwt from "jsonwebtoken"

import 'dotenv/config'

export const verifyToken = (req,res,next) => {

    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    // data is of form authorisation : bearer <jsonwebtoken>

    if (!token) {
        return res.status(401).json({ err: "Access denied. No token provided." });
    }

    try {
        // 3. Verify the token using secret key
        const verifiedData = jwt.verify(token, process.env.JWT_SECRET);
        
        
        req.user = verifiedData;
        
        
        next(); 
        
    } catch (error) {

        return res.status(403).json({ err: "Invalid or expired token." });
    }


}