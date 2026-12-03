import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import ProvidersPage from "../src/pages/admin/ProvidersPage";

// ------------------------------------------------------
// Mocks
// ------------------------------------------------------

const {
  obtenerProveedores,
  registrarProveedor,
  editarProveedorApi,
  eliminarProveedorApi,
  confirmar,
} = vi.hoisted(() => ({
  obtenerProveedores: vi.fn(),
  registrarProveedor: vi.fn(),
  editarProveedorApi: vi.fn(),
  eliminarProveedorApi: vi.fn(),
  confirmar: vi.fn(),
}));

vi.mock("../src/services/api", () => ({
  obtenerProveedores,
  registrarProveedor,
  editarProveedorApi,
  eliminarProveedorApi,
}));

vi.mock("../src/context/dialogosContexto", () => ({
  useDialogos: () => ({ confirmar }),
}));

vi.mock("../src/components/common/Modal", () => ({
  default: ({
    isOpen,
    title,
    children,
  }: {
    isOpen: boolean;
    title: string;
    children: ReactNode;
  }) =>
    isOpen ? (
      <div role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    ) : null,
}));

vi.mock("../src/components/common/Alert", () => ({
  default: ({
    type,
    message,
    onClose,
  }: {
    type?: string;
    message?: string | null;
    onClose?: () => void;
  }) =>
    message ? (
      <div role="alert" data-type={type}>
        <span>{message}</span>
        {onClose && (
          <button type="button" onClick={onClose}>
            Cerrar alerta
          </button>
        )}
      </div>
    ) : null,
}));

vi.mock("../src/components/common/Badge", () => ({
  default: ({ children }: { children: ReactNode }) => (
    <span>{children}</span>
  ),
}));

// ------------------------------------------------------
// Datos de prueba
// ------------------------------------------------------

const proveedoresIniciales = [
  {
    id: 1,
    nombre: "TransCarga SAS",
    tipo: "Logistica",
    ciudad: "Bogota",
    telefono: "3001234567",
    correo: "contacto@transcarga.com",
    estado: "Activo",
  },
  {
    id: 2,
    nombre: "AgroInsumos",
    tipo: "Insumos",
    ciudad: "Medellin",
    telefono: "3109876543",
    correo: "ventas@agroinsumos.com",
    estado: "Inactivo",
  },
  {
    id: 3,
    nombre: "Empaques del Campo",
    tipo: "Empaque",
    ciudad: "Cali",
    telefono: "",
    correo: "",
    estado: "Activo",
  },
  {
    id: 4,
    nombre: "FrioLogistica",
    tipo: "Refrigeracion",
    ciudad: "Soacha",
    telefono: "",
    correo: "",
    estado: "",
  },
];

const proveedorNuevo = {
  id: 5,
  nombre: "Nuevo Transporte",
  tipo: "Logistica",
  ciudad: "Bogota",
  telefono: "3001112233",
  correo: "nuevo@transporte.com",
  estado: "Activo",
};

// ------------------------------------------------------
// Helpers
// ------------------------------------------------------

const buscar = () =>
  screen.getByPlaceholderText("Buscar por nombre o ciudad...");

const abrirFormularioCrear = () => {
  fireEvent.click(
    screen.getByRole("button", { name: /Nuevo Proveedor/i }),
  );
};

const obtenerFila = (nombre: string) => {
  const fila = screen.getByText(nombre).closest("tr");

  if (!fila) {
    throw new Error(`No se encontró la fila de ${nombre}`);
  }

  return fila;
};

const abrirEdicion = (nombre: string) => {
  fireEvent.click(
    within(obtenerFila(nombre)).getByRole("button", {
      name: /Editar/i,
    }),
  );
};

const fillOutForm = () => {
  fireEvent.change(
    screen.getByPlaceholderText("Ej: TransCarga SAS"),
    {
      target: { value: "Nuevo Transporte" },
    },
  );

  fireEvent.change(
    screen.getByPlaceholderText(/Medell/i),
    {
      target: { value: "Bogota" },
    },
  );

  fireEvent.change(
    screen.getByPlaceholderText("+57 300 000 0000"),
    {
      target: { value: "3001112233" },
    },
  );

  fireEvent.change(
    screen.getByPlaceholderText("contacto@empresa.com"),
    {
      target: { value: "nuevo@transporte.com" },
    },
  );
};

// ------------------------------------------------------
// Suite de pruebas
// ------------------------------------------------------

describe("ProvidersPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    obtenerProveedores.mockResolvedValue(proveedoresIniciales);
    registrarProveedor.mockResolvedValue(proveedorNuevo);
    editarProveedorApi.mockResolvedValue(proveedoresIniciales[0]);
    eliminarProveedorApi.mockResolvedValue(undefined);
    confirmar.mockResolvedValue(true);
  });

  afterEach(() => {
    cleanup();
  });

  // ----------------------------------------------------
  // Carga inicial
  // ----------------------------------------------------

  it("debe mostrar el título de gestión de proveedores", async () => {
    render(<ProvidersPage />);

    // ✅ Corregido: UTF-8 limpio ("Gestión" en lugar de "GestiÃ³n")
    expect(
      screen.getByText(/Gestión de Proveedores/i),
    ).toBeTruthy();

    expect(await screen.findByText("TransCarga SAS")).toBeTruthy();
  });

  it("debe consultar los proveedores al cargar", async () => {
    render(<ProvidersPage />);

    await waitFor(() => {
      expect(obtenerProveedores).toHaveBeenCalledTimes(1);
    });
  });

  it("debe mostrar los proveedores recibidos de la API", async () => {
    render(<ProvidersPage />);

    expect(await screen.findByText("TransCarga SAS")).toBeTruthy();
    expect(screen.getByText("AgroInsumos")).toBeTruthy();
    expect(screen.getByText("Empaques del Campo")).toBeTruthy();
  });

  it("debe mostrar un mensaje cuando no existen proveedores", async () => {
    obtenerProveedores.mockResolvedValue([]);

    render(<ProvidersPage />);

    expect(
      await screen.findByText("No se encontraron proveedores."),
    ).toBeTruthy();
  });

  it("debe manejar una respuesta que no sea un arreglo", async () => {
    obtenerProveedores.mockResolvedValue(null);

    render(<ProvidersPage />);

    expect(
      await screen.findByText("No se encontraron proveedores."),
    ).toBeTruthy();
  });

  it("debe mostrar un error cuando falla la carga", async () => {
    obtenerProveedores.mockRejectedValue(new Error("Error de conexión"));

    render(<ProvidersPage />);

    expect(
      await screen.findByText("Error de conexión"),
    ).toBeTruthy();
  });

  // ----------------------------------------------------
  // Estadísticas parametrizadas
  // ----------------------------------------------------

  it.each([
    { id: "stat-total", esperado: "4", nombre: "total" },
    { id: "stat-logistica", esperado: "1", nombre: "logística" },
    { id: "stat-insumos", esperado: "1", nombre: "insumos" },
    { id: "stat-activos", esperado: "3", nombre: "activos" },
  ])(
    "debe calcular correctamente los proveedores $nombre",
    async ({ id, esperado }) => {
      render(<ProvidersPage />);

      await screen.findByText("TransCarga SAS");

      expect(document.getElementById(id)?.textContent).toBe(esperado);
    },
  );

  // ----------------------------------------------------
  // Búsqueda y filtros
  // ----------------------------------------------------

  it.each([
    {
      descripcion: "por nombre",
      texto: "AgroInsumos",
      esperado: "AgroInsumos",
      oculto: "TransCarga SAS",
    },
    {
      descripcion: "por ciudad",
      texto: "Medellin",
      esperado: "AgroInsumos",
      oculto: "TransCarga SAS",
    },
    {
      descripcion: "ignorando mayúsculas y espacios",
      texto: "  TRANSCARGA  ",
      esperado: "TransCarga SAS",
      oculto: "AgroInsumos",
    },
  ])(
    "debe buscar proveedores $descripcion",
    async ({ texto, esperado, oculto }) => {
      render(<ProvidersPage />);

      await screen.findByText("TransCarga SAS");

      fireEvent.change(buscar(), {
        target: { value: texto },
      });

      expect(screen.getByText(esperado)).toBeTruthy();
      expect(screen.queryByText(oculto)).toBeNull();
    },
  );

  it("debe filtrar proveedores por tipo", async () => {
    render(<ProvidersPage />);

    await screen.findByText("TransCarga SAS");

    const selects = screen.getAllByRole("combobox");
    fireEvent.change(selects[0], {
      target: { value: "Insumos" },
    });

    expect(screen.getByText("AgroInsumos")).toBeTruthy();
    expect(screen.queryByText("TransCarga SAS")).toBeNull();
  });

  // ----------------------------------------------------
  // Crear, editar y eliminar
  // ----------------------------------------------------

  it("debe registrar un nuevo proveedor correctamente", async () => {
    render(<ProvidersPage />);
    await screen.findByText("TransCarga SAS");

    abrirFormularioCrear();
    fillOutForm();

    fireEvent.click(screen.getByRole("button", { name: /Guardar/i }));

    await waitFor(() => {
      expect(registrarProveedor).toHaveBeenCalledTimes(1);
    });
  });

  it("debe editar un proveedor existente", async () => {
    render(<ProvidersPage />);
    await screen.findByText("TransCarga SAS");

    abrirEdicion("TransCarga SAS");

    fireEvent.change(screen.getByPlaceholderText("Ej: TransCarga SAS"), {
      target: { value: "TransCarga Editado" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Guardar/i }));

    await waitFor(() => {
      expect(editarProveedorApi).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ nombre: "TransCarga Editado" }),
      );
    });
  });

  it("debe eliminar un proveedor al confirmar", async () => {
    render(<ProvidersPage />);
    await screen.findByText("TransCarga SAS");

    fireEvent.click(
      within(obtenerFila("TransCarga SAS")).getByRole("button", {
        name: /Eliminar/i,
      }),
    );

    await waitFor(() => {
      expect(confirmar).toHaveBeenCalledTimes(1);
      expect(eliminarProveedorApi).toHaveBeenCalledWith(1);
    });
  });
});
