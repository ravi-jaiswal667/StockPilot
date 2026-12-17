require("dotenv").config();
const jwt = require("jsonwebtoken");

const authMiddleware = (req, res, next) => {

    const authHeader = req.headers["authorization"];
    // console.log("authHeader", authHeader);
    const token = authHeader && authHeader.split(' ')[1];
    // console.log("token", token);
    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Access denied!!, Please put valid token"
        })
    }
    // decode the token
    try {
        const decodedToken = jwt.verify(token, process.env.JWT_SECRET_KEY);
        req.userInfo = decodedToken;
        // console.log("decodedToken", decodedToken);
        // console.log("req.userInfo", req.userInfo);
        next();
    }
    catch (error) {
        res.status(401).json({
            success: false,
            message: "Failed to decode the token"
        })
    }
}

module.exports = authMiddleware;


