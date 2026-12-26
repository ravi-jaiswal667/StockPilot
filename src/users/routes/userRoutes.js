const express = require("express");
const router = express.Router();

const { registerUser, logInUser, registerCustomer } = require("../controllers/usersController");
const authMiddleware = require("../../middleware/auth-middleware");

router.post('/user/register', authMiddleware, registerUser);
router.post('/user/logIn', logInUser);

router.post("/customer/register", authMiddleware, registerCustomer);

module.exports = router;

