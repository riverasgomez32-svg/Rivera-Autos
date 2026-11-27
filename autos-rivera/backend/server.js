require("dotenv").config();
const express = require("express");
const cors = require("cors");
const autosRoutes = require("./routes/autos.routes");
const citasRoutes = require("./routes/citas.routes");
const authRoutes = require("./routes/auth.routes");

const app = express();
const PORT = process.env.PORT || 3000;

// cors y json SIEMPRE antes de las rutas
app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", proyecto: "Autos Rivera API" });
});

app.use("/api/auth", authRoutes);
app.use("/api/autos", autosRoutes);
app.use("/api/citas", citasRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "Ruta no encontrada" });
});

app.listen(PORT, () => {
  console.log(`Servidor de Autos Rivera corriendo en http://localhost:${PORT}`);
});
