require("dotenv").config();
const jwt = require("jsonwebtoken");

const generateToken = (user) => {
    return jwt.sign({
        id: user.id,
        name: user.name,
        password: user.password,
        role: user.role
    }, process.env.JWT_SECRET_KEY, { expiresIn: '1h' });
}

module.exports = generateToken;

