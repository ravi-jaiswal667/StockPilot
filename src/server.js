require("dotenv").config();
const express = require("express");
const app = express();
const userRoute = require("./users/routes/userRoutes");
const purChaseRoute = require("./PurchaseManagement/routers/purchaseManRoutes");
const ordersStatusRoute = require("./PurchaseManagement/routers/ordersStatusRoute");
const PORT = process.env.PORT || 3000;
app.use(express.json());

app.use('/api', userRoute);
app.use('/api', purChaseRoute);
app.use('/api', ordersStatusRoute);

app.listen(PORT, () => {
    console.log(`Server is listening on PORT ${PORT}`);
});

