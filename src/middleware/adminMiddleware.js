
const adminMiddleware = async (req, res, next) => {

    if (req.userInfo.role !== 'ADMIN') {
        return res.status(401).json({
            success: false,
            message: "Access denied! User is not Admin"
        })
    }

    next();
}

module.exports = adminMiddleware;

