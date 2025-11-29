const bcrypt = require("bcryptjs");
const User = require("../models/userModel");

const authController = {
  // Halaman register
  getRegister: (req, res) => {
    res.render("register");
  },

  // Halaman login
  getLogin: (req, res) => {
    res.render("login");
  },

  // Proses register
  register: async (req, res) => {
    try {
      const { nama, username, password, alamat } = req.body;
    
      const hashedPassword = await bcrypt.hash(password, 10);

      // Simpan ke database
      const pelanggan = new User({
        nama_user: nama,
        username,
        password: hashedPassword,
        role: "pelanggan",
        alamat,
      });

      await pelanggan.save();
      res.redirect("/auth/login");
    } catch (error) {
      console.error("Error saat register:", error);
      res.status(500).send("Terjadi kesalahan saat registrasi");
    }
  },

  // Proses login
  login: async (req, res) => {
    try {
      const { username, password } = req.body;

      const user = await User.findOne({ username });
      if (!user) {
        return res.status(401).send("Username atau password salah");
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).send("Username atau password salah");
      }

      req.session.user = {
        id: user._id,
        username: user.username,
        nama: user.nama_user,
        role: user.role,
      };

      console.log("Login sukses:", req.session.user);

      res.redirect('/barang/transaksi');
    } catch (error) {
      console.error("Error saat login:", error);
      res.status(500).send("Terjadi kesalahan saat login");
    }
  },

  logout: (req, res) => {
    req.session.destroy();
     res.redirect("/auth/login");
  },
};

module.exports = authController;
