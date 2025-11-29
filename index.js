const express = require("express");
const path = require("path");
const dotenv = require("dotenv").config();
const session = require("express-session");
const connectDB = require("./config/connectDb");

const authRoutes = require("./routes/authRoutes");
const kategoriRoutes = require("./routes/kategoriRoutes");
const barangRoutes = require("./routes/barangRoutes");

const keranjangRoutes = require("./routes/keranjangRoutes");  
const pembelianRoutes = require("./routes/pembelianRoutes");
const penjualanRoutes = require("./routes/penjualanRoutes");

const app = express();
const port = process.env.PORT || 3000;

// Koneksi ke DB
connectDB();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(
  session({
    secret: "rahasia-anda",
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false },
  })
);

app.use((req, res, next) => {
  res.locals.session = req.session;
  next();
});

// Routing
app.use("/auth", authRoutes);
app.use("/kategori", kategoriRoutes);
app.use("/barang", barangRoutes);
app.use("/keranjang", keranjangRoutes);
app.get("/", (req, res) => {
  res.redirect("/auth/login");
});

app.use("/pembelian", pembelianRoutes);
app.use("/penjualan", penjualanRoutes);

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
