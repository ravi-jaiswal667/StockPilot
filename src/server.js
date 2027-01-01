require("dotenv").config();
const express = require("express");
const app = express();
const userRoute = require("./users/routes/userRoutes");
const purChaseRoute = require("./PurchaseManagement/routers/purchaseManRoutes");
const ordersStatusRoute = require("./PurchaseManagement/routers/ordersStatusRoute");
const sellRoute = require("./SalesManagement/routes/saleManRoutes");
const sellStatusRoute = require("./SalesManagement/routes/saleStatusRoute");
const paymentRoute = require("./paymentmanagement/routes/paymentRoutes");
const sellReturnRoute = require("./SaleReturn/routes/saleReturnRoutes");
const warrantyRoutes = require("./warrantyManagement/routes/warrantyRoutes");
const lowStockRoutes = require("./LowStockAlerts/routes/LowStockRoutes");
const PORT = process.env.PORT || 3000;
app.use(express.json());

app.use('/api', userRoute);
app.use('/api', purChaseRoute);
app.use('/api', ordersStatusRoute);
app.use("/api", sellRoute);
app.use("/api", sellStatusRoute);
app.use("/api", paymentRoute);
app.use("/api", sellReturnRoute);
app.use("/api", warrantyRoutes);
app.use("/api", lowStockRoutes);

app.listen(PORT, () => {
    console.log(`Server is listening on PORT ${PORT}`);
});

