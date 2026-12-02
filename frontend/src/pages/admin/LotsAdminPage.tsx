import { useState, useEffect } from "react";
import type { FormEvent } from "react";
import {
  obtenerLotes,
  obtenerCategorias,
  obtenerUsuarios,
  eliminarLoteApi,
  registrarLote,
  editarLoteApi,
} from "../../services/api";
import Alert from "../../components/common/Alert";
import Modal from "../../components/common/Modal";
import { useDialogos } from "../../context/DialogosContext";
import type {
  Categoria,
  DatosLoteNuevo,
  EstadoAlerta,
  Lote,
  Usuario,
} from "../../types";
import { mensajeError } from "../../utils/errores";

export default function LotsAdminPage() {
  const { confirmar } = useDialogos();
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [filtroTexto, setFiltroTexto] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [cargando, setCargando] = useState(true);
  const [alerta, setAlerta] = useState<EstadoAlerta | null>(null);
  const [modalAbrir, setModalAbrir] = useState(false);
  const [loteEditando, setLoteEditando] = useState<Lote | null>(null);
  const [formData, setFormData] = useState({
    nombre_producto: "",
    cantidad_total_kg: "",
    categoria_nombre: "Hortaliza",
    productor_id: "",
    fecha_cosecha_estimada: "",
    estado: "Activo",
  });
  const [alertaModal, setAlertaModal] = useState<EstadoAlerta | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargarDatos = async () => {
    try {
      const [l, c, u] = await Promise.allSettled([
        obtenerLotes(),
        obtenerCategorias(),
        obtenerUsuarios(),
      ]);
      if (l.status === "fulfilled" && Array.isArray(l.value)) setLotes(l.value);
      if (c.status === "fulfilled" && Array.isArray(c.value)) setCategorias(c.value);
      if (u.status === "fulfilled" && Array.isArray(u.value)) {
        setUsuarios(u.value.filter((us) => us.rol === "Productor"));
      }
    } catch (err) {
      setAlerta({
        type: "error",
        message: mensajeError(err, "Error al cargar lotes."),
      });
    } finally {
      setCargando(false);
    }
  };

  // ✅ Corrección L48: uso de 'void' para promesa intencionalmente no esperada
  useEffect(() => {
    void cargarDatos();
  }, []);

  const manejarEliminar = async (id: number) => {
    if (!(await confirmar("¿Seguro que deseas eliminar este lote del sistema?"))) {
      return;
    }
    try {
      await eliminarLoteApi(id);
      setAlerta({ type: "ok", message: "Lote eliminado correctamente." });
      // ✅ Corrección L56: 'await' antes de cargarDatos()
      await cargarDatos();
    } catch (err) {
      setAlerta({
        type: "error",
        message: mensajeError(err, "No se pudo eliminar el lote."),
      });
    }
  };

  const abrirModal = (lote: Lote | null = null) => {
    setLoteEditando(lote);
    if (lote) {
      setFormData({
        nombre_producto: lote.producto || "",
        cantidad_total_kg: String(lote.cantidad ?? ""),
        categoria_nombre: lote.categoria || "Hortaliza",
        productor_id: String(lote.productor_id ?? ""),
        fecha_cosecha_estimada: lote.fecha_cosecha || "",
        estado: lote.estado || "Activo",
      });
    } else {
      setFormData({
        nombre_producto: "",
        cantidad_total_kg: "",
        categoria_nombre: categorias[0]?.nombre || "Hortaliza",
        productor_id: String(usuarios[0]?.id ?? ""),
        fecha_cosecha_estimada: "",
        estado: "Activo",
      });
    }
    setAlertaModal(null);
    setModalAbrir(true);
  };

  const cerrarModal = () => {
    setModalAbrir(false);
  };

  const guardarLote = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setGuardando(true);
    setAlertaModal(null);

    // ✅ Corrección L98 y L100: uso de Number.parseInt en lugar de parseInt
    const datos: DatosLoteNuevo = {
      producto: formData.nombre_producto.trim(),
      cantidad: Number.parseInt(formData.cantidad_total_kg, 10) || 0,
      categoria: formData.categoria_nombre,
      productor_id: Number.parseInt(formData.productor_id, 10),
      fecha_cosecha: formData.fecha_cosecha_estimada || null,
      estado: formData.estado,
    };

    if (!datos.producto || datos.cantidad < 1) {
      setAlertaModal({
        type: "error",
        message: "Producto y cantidad son obligatorios.",
      });
      setGuardando(false);
      return;
    }

    try {
      if (loteEditando) {
        const { productor_id: _productorId, ...cambios } = datos;
        void _productorId;
        await editarLoteApi(loteEditando.id, cambios);
        setAlerta({ type: "ok", message: "Lote actualizado." });
      } else {
        await registrarLote(datos);
        setAlerta({ type: "ok", message: "Lote creado." });
      }
      cerrarModal();
      // ✅ Corrección L123: 'await' antes de cargarDatos()
      await cargarDatos();
    } catch (err) {
      setAlertaModal({
        type: "error",
        message: mensajeError(err, "Error al guardar el lote."),
      });
    } finally {
      setGuardando(false);
    }
  };

  const filtrados = lotes.filter((l) => {
    const coincideTexto =
      !filtroTexto ||
      (l.producto || "").toLowerCase().includes(filtroTexto.toLowerCase()) ||
      (l.productor || "").toLowerCase().includes(filtroTexto.toLowerCase());
    const coincideCat = !filtroCategoria || l.categoria === filtroCategoria;
    const coincideEstado = !filtroEstado || l.estado === filtroEstado;
    return coincideTexto && coincideCat && coincideEstado;
  });

  const activos = lotes.filter((l) => l.estado === "Activo").length;
  const kgTotal = lotes.reduce((s, l) => s + (l.cantidad || 0), 0);
  const cats = new Set(lotes.map((l) => l.categoria)).size;

  const limpiarFiltro = () => {
    setFiltroTexto("");
    setFiltroCategoria("");
    setFiltroEstado("");
  };

  return (
    <>
      <div className="cabecera-panel">
        <div>
          <h2>
            Gestión de Lotes <span className="badge-rol badge-admin">ADMIN</span>
          </h2>
          <p>Todos los cultivos registrados en la plataforma</p>
        </div>
        <button className="btn-verde" onClick={() => abrirModal()}>
          + Nuevo Lote
        </button>
      </div>

      <div className="fila-stats">
        <div className="stat-tarjeta" data-icono="🌱">
          <div className="stat-numero">{cargando ? "—" : lotes.length}</div>
          <div className="stat-etiqueta">Lotes totales</div>
        </div>
        <div className="stat-tarjeta stat-azul" data-icono="✅">
          <div className="stat-numero">{cargando ? "—" : activos}</div>
          <div className="stat-etiqueta">Activos</div>
        </div>
        <div className="stat-tarjeta stat-marron" data-icono="⚖️">
          <div className="stat-numero">
            {cargando ? "—" : `${kgTotal.toLocaleString("es-CO")} kg`}
          </div>
          <div className="stat-etiqueta">Kg Totales</div>
        </div>
        <div className="stat-tarjeta stat-naranja" data-icono="📦">
          <div className="stat-numero">{cargando ? "—" : cats}</div>
          <div className="stat-etiqueta">Categorías</div>
        </div>
      </div>

      <Alert
        type={alerta?.type}
        message={alerta?.message}
        onClose={() => setAlerta(null)}
      />

      {/* Filtros */}
      <div className="barra-filtro margen-top-24">
        <input
          type="text"
          className="campo-input"
          placeholder="Buscar producto..."
          value={filtroTexto}
          onChange={(e) => setFiltroTexto(e.target.value)}
        />
        <select
          className="campo-input input-angosto"
          style={{ maxWidth: "160px" }}
          value={filtroCategoria}
          onChange={(e) => setFiltroCategoria(e.target.value)}
        >
          <option value="">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c.nombre} value={c.nombre}>
              {c.nombre}
            </option>
          ))}
        </select>
        <select
          className="campo-input input-angosto"
          style={{ maxWidth: "160px" }}
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
        >
          <option value="">Todos los estados</option>
          <option value="Activo">Activo</option>
          <option value="Agotado">Agotado</option>
          <option value="Inactivo">Inactivo</option>
        </select>
        {(filtroTexto || filtroCategoria || filtroEstado) && (
          <button type="button" className="btn-secundario" onClick={limpiarFiltro}>
            Limpiar
          </button>
        )}
      </div>

      {/* Tabla de lotes (ajusta columnas/clases si tenías estilos específicos) */}
      <div className="tabla-contenedor margen-top-16">
        <table className="tabla-admin">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Categoría</th>
              <th>Productor</th>
              <th>Cantidad (kg)</th>
              <th>Cosecha</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((lote) => (
              <tr key={lote.id}>
                <td>{lote.producto}</td>
                <td>{lote.categoria}</td>
                <td>{lote.productor}</td>
                <td>{lote.cantidad} kg</td>
                <td>{lote.fecha_cosecha || "—"}</td>
                <td>{lote.estado}</td>
                <td>
                  <button type="button" onClick={() => abrirModal(lote)}>
                    Editar
                  </button>
                  <button type="button" onClick={() => void manejarEliminar(lote.id)}>
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
