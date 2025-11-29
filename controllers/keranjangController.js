const KeranjangPembelian = require("../models/KeranjangPembelian");
const Barang = require("../models/barangModel");
const Penjualan = require("../models/penjualanModel");
const DetailTransaksi = require("../models/detailTransaksiModel");
const User = require("../models/userModel");
const fs = require("fs");
const path = require("path");
const pdf = require("pdf-creator-node");

const keranjangController = {
  // ✅ Menampilkan daftar keranjang user
  getDaftarKeranjang: async (req, res) => {
    try {
      const keranjang = await KeranjangPembelian.find({
        user_id: req.session.user.id,
      }).populate("id_barang");

      res.render("keranjang", { keranjang });
    } catch (error) {
      console.error(error);
      res.status(500).send("Terjadi kesalahan saat memuat keranjang.");
    }
  },

  // ✅ Menambahkan barang ke keranjang
  tambahBarangKedalamKeranjang: async (req, res) => {
    try {
      const id = req.params.id;
      const user_id = req.session.user.id;

      const keranjang = new KeranjangPembelian({
        id_barang: id,
        jumlah: 1,
        user_id,
      });

      await keranjang.save();
      res.redirect("/barang/transaksi");
    } catch (error) {
      console.error(error);
      res.status(500).send("Terjadi kesalahan saat menambah barang ke keranjang.");
    }
  },

  // ✅ Menambah jumlah barang di keranjang
  tambahJumlahBarang: async (req, res) => {
    try {
      const id = req.params.id;
      const keranjang = await KeranjangPembelian.findById(id);
      keranjang.jumlah += 1;
      await keranjang.save();
      res.redirect("/keranjang");
    } catch (error) {
      console.error(error);
      res.status(500).send("Terjadi kesalahan saat menambah jumlah barang.");
    }
  },

  // ✅ Mengurangi jumlah barang di keranjang
  kurangiJumlahBarang: async (req, res) => {
    try {
      const id = req.params.id;
      const keranjang = await KeranjangPembelian.findById(id);
      if (keranjang.jumlah > 1) {
        keranjang.jumlah -= 1;
        await keranjang.save();
      }
      res.redirect("/keranjang");
    } catch (error) {
      console.error(error);
      res.status(500).send("Terjadi kesalahan saat mengurangi jumlah barang.");
    }
  },

  // ✅ Menghapus satu barang dari keranjang
  deleteKeranjang: async (req, res) => {
    try {
      const id = req.params.id;
      await KeranjangPembelian.findByIdAndDelete(id);
      res.redirect("/keranjang");
    } catch (error) {
      console.error(error);
      res.status(500).send("Terjadi kesalahan saat menghapus barang dari keranjang.");
    }
  },

  // ✅ Menghapus semua barang dari keranjang (clear)
  clearKeranjang: async (req, res) => {
    try {
      const user_id = req.session.user.id;
      await KeranjangPembelian.deleteMany({ user_id });
      res.redirect("/keranjang");
    } catch (error) {
      console.error(error);
      res.status(500).send("Terjadi kesalahan saat menghapus semua isi keranjang.");
    }
  },

  // ✅ Proses pembelian dan simpan transaksi
  beliBarang: async (req, res) => {
    try {
      const user_id = req.session.user.id;
      const metodePembayaran = req.body.metode_pembayaran;
      const keranjang = await KeranjangPembelian.find({ user_id }).populate("id_barang");

      if (!keranjang.length) return res.status(400).send("Keranjang kosong.");

      let totalHarga = 0;

      for (const item of keranjang) {
        const barang = item.id_barang;
        if (!barang) continue;

        if (barang.stok_barang < item.jumlah) {
          return res.status(500).send(`Stok barang ${barang.nama_barang} tidak cukup.`);
        }

        const subTotal = barang.harga_barang * item.jumlah;
        totalHarga += subTotal;

        await Barang.findByIdAndUpdate(item.id_barang._id, {
          $inc: { stok_barang: -item.jumlah },
        });

        const updatedBarang = await Barang.findById(item.id_barang._id);
        if (updatedBarang.stok_barang < 1) {
          await Barang.findByIdAndUpdate(item.id_barang._id, {
            status_ketersediaan: "Habis",
          });
        }
      }

      const newPenjualan = new Penjualan({
        id_user: user_id,
        tanggal: new Date(),
        pembayaran: metodePembayaran,
        total: totalHarga,
        status_transaksi: "Selesai",
      });
      const savedPenjualan = await newPenjualan.save();

      for (const item of keranjang) {
        await new DetailTransaksi({
          id_penjualan: savedPenjualan._id,
          id_barang: item.id_barang._id,
          jumlah: item.jumlah,
          harga_satuan: item.id_barang.harga_barang,
          sub_total: item.id_barang.harga_barang * item.jumlah,
        }).save();
      }

      // Kosongkan keranjang setelah beli
      await KeranjangPembelian.deleteMany({ user_id });

      // Arahkan ke halaman struk
      res.redirect(`/keranjang/struk/${savedPenjualan._id}`);
    } catch (error) {
      console.log(error);
      res.status(500).send("Terjadi kesalahan saat memproses pembelian.");
    }
  },

  // ✅ Menampilkan struk pembelian di browser
  getStrukKeranjang: async (req, res) => {
    try {
      const id = req.params.id;
      const penjualan = await Penjualan.findById(id).populate("id_user");
      const detail = await DetailTransaksi.find({ id_penjualan: penjualan._id }).populate("id_barang");

      let totalHarga = 0;
      detail.forEach((item) => {
        totalHarga += item.harga_satuan * item.jumlah;
      });

      res.render("downloadStruk", { penjualan, detail, totalHarga });
    } catch (error) {
      console.log(error);
      res.status(500).send("Terjadi kesalahan saat menampilkan struk.");
    }
  },

  // ✅ Cetak struk menjadi file PDF
  cetakStruk: async (req, res) => {
    try {
      const penjualanId = req.params.id;
      const penjualan = await Penjualan.findById(penjualanId).populate("id_user");
      const detail = await DetailTransaksi.find({ id_penjualan: penjualanId }).populate("id_barang");

      if (!penjualan) return res.status(404).send("Transaksi tidak ditemukan.");

      let totalHarga = 0;
      let detailItems = [];

      detail.forEach((d) => {
        const subTotal = d.harga_satuan * d.jumlah;
        totalHarga += subTotal;
        detailItems.push({
          nama_barang: d.id_barang.nama_barang,
          harga: d.harga_satuan,
          jumlah: d.jumlah,
          total: subTotal,
        });
      });

      const templatePath = path.join(__dirname, "../template/templateStrukKeranjangPDF.html");
      if (!fs.existsSync(templatePath)) {
        return res.status(404).send("Template struk tidak ditemukan.");
      }

      const html = fs.readFileSync(templatePath, "utf8");

      const outputDir = path.join(__dirname, "../output");
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir);
      }

      const document = {
        html,
        data: {
          barang: detailItems,
          total_harga: totalHarga,
          metode_pembayaran: penjualan.pembayaran,
          tanggal_pembelian: new Date(penjualan.tanggal).toLocaleString("id-ID"),
          nama_pembeli: penjualan.id_user.nama_user,
        },
        path: path.join(outputDir, "struk_pembelian.pdf"),
      };

      const options = { format: "A4", orientation: "portrait", border: "10mm" };

      await pdf.create(document, options);
      res.download(path.join(outputDir, "struk_pembelian.pdf"));
    } catch (error) {
      console.log(error);
      res.status(500).send("Terjadi kesalahan saat mencetak struk.");
    }
  },
};

module.exports = keranjangController;
