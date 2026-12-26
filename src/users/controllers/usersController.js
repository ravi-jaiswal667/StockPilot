const prisma = require('../../config/prisma');
const bcrypt = require("bcrypt")
const generateTokenAnother = require("../../utils/generateJWT")
const registerUser = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;
        // we should first hash the password before saving it into the table
        const salt = await bcrypt.genSalt(10);
        const hashPassword = await bcrypt.hash(password, salt);
        const newUser = await prisma.User.create({
            data: { name, email, password: hashPassword, role }
        });
        res.status(201).json({
            success: true,
            user: newUser
        })
    }
    catch (err) {
        console.error("Error while registering user", err);
        res.json(500).json({
            success: false,
            error: err
        })
    }
}

const logInUser = async (req, res) => {
    try {
        const { email, password } = req.body;
        const findUser = await prisma.User.findUnique({
            where: {
                email: email
            }
        });
        if (!findUser) {
            return res.status(201).json({
                success: false,
                message: `No user with email ${email} exists!!`
            })
        }
        // check whether the password entered is correct or not
        const checkPassword = await bcrypt.compare(password, findUser.password);
        if (!checkPassword) {
            return res.status(201).json({
                success: false,
                message: `User entered wrong password`
            })
        }
        // generateJWT
        const token = generateTokenAnother(findUser); // Authentication
        res.status(200).json({
            success: true,
            Token: token
        })
    }
    catch (err) {
        console.error("Error while logIn user", err);
        res.json(500).json({
            success: false,
            error: err
        })
    }
}

const registerCustomer = async (req, res) => {
    try {
        const { name, phone, address } = req.body;
        const customer = await prisma.customer.create({
            data: { name, phone, address }
        });
        res.status(201).json({
            success: true,
            customer: customer
        })
    }
    catch (err) {
        console.error(`Error while registering customer, ${err}`);
        res.status(400).json({
            success: false,
            err: err
        })
    }
}

module.exports = { registerUser, logInUser, registerCustomer };

