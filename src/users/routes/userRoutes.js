const express = require("express");
const router = express.Router();

const { registerUser, logInUser } = require("../controllers/usersController");
const authMiddleware = require("../../middleware/auth-middleware");

router.post('/user/register', authMiddleware, registerUser);
router.post('/user/logIn', logInUser);


module.exports = router;

