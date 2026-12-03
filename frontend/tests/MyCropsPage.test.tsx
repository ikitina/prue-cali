
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from "vitest";

import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
  within,
} from "@testing-library/react";

import type { ReactNode } from "react";

import MyCropsPage from "../src/pages/producer/MyCropsPage";

// ------------------------------------------------------
// MOCKS
// ------------------------------------------------------

const mocks = vi.hoisted(() => ({
  obtenerLotes: vi.fn(),
  obtenerCategorias: vi.fn(),
  registrarLote: vi.fn(),
  editarLoteApi: vi.fn(),
  eliminarLoteApi: vi.fn(),
  actualizarEstadoCultivo: vi.fn(),
  crearIncidencia: vi.fn(),
  confirmar: vi.fn(),
  avisar: vi.fn(),
  mensajeError: vi.fn(),
  user: { id: 1 },
}));

vi.mock("../src/context/authContexto", () => ({
  useAuth: () => ({
    user: mocks.user,
  }),
}));

vi.mock("../src/context/dialogosContexto", () => ({
  useDialogos: () => ({
    confirmar: mocks.confirmar,
    avisar: mocks.avisar,
  }),
}));

vi.mock("../src/services/api", () => ({
  obtenerLotes: mocks.obtenerLotes,
  obtenerCategorias: mocks.obtenerCategorias,
  registrarLote: mocks.registrarLote,
  editarLoteApi: mocks.editarLoteApi,
  eliminarLoteApi: mocks.eliminarLoteApi,
  actualizarEstadoCultivo: mocks.actualizarEstadoCultivo,
  crearIncidencia: mocks.crearIncidencia,
}));

vi.mock("../src/utils/errores", () => ({
  mensajeError: mocks.mensajeError,
}));

// Mock de Alert usando los nombres de propiedades reales.
vi.mock("../src/components/common/Alert", () => ({
  default: ({
    type,
    message,
    onClose,
  }: {
    type?: string;
    message?: string;
    onClose?: () => void;
  }) => {
    if (!message) return null;

    return (
      <div role="alert" data-type={type}>
        <span>{message}</span>
        <button type="button" onClick={onClose}>
          Cerrar alerta
        </button>
      </div>
    );
  },
}));

// Mock de Modal.
vi.mock("../src/components/common/Modal", () => ({
  default: ({
    children,
    isOpen,
    abierto,
    title,
    titulo,
  }: {
    children: ReactNode;
    isOpen?: boolean;
    abierto?: boolean;
    title?: string;
    titulo?: string;
  }) => {
    if (isOpen === false || abierto === false) {
      return null;
    }

    return (
      <div
        role="dialog"
        aria-label={title ?? titulo ?? "Modal"}
      >
        {children}
      </div>
    );
  },
}));

// ------------------------------------------------------
// DATOS DE PRUEBA
// ------------------------------------------------------

const categorias = [
  {
    id: 1,
    nombre: "Hortaliza",
  },
  {
    id: 2,
    nombre: "Fruta",
  },
];

// IMPORTANTE:
// El componente utiliza lote.cantidad, no cantidad_total_kg.
const lotePrueba = {
  id: 10,
  productor_id: 1,
  producto: "Tomate Chonto",
  cantidad: 2000,
  kg_reservados: 300,
  precio_kg: 2500,
  categoria: "Hortaliza",
  fecha_cosecha: "2026-12-20",
  estado_cultivo: "Siembra",
  estado: "Activo",
  anticipo_pct: 30,
  horas_limite_pago: 24,
  imagen_url: "",
  ingreso_proyectado_total: 5000000,
};

const otroLote = {
  id: 11,
  productor_id: 1,
  producto: "Papa Criolla",
  cantidad: 2000,
  kg_reservados: 300,
  precio_kg: 2500,
  categoria: "Hortaliza",
  fecha_cosecha: "2026-12-20",
  estado_cultivo: "Crecimiento",
  estado: "Activo",
  anticipo_pct: 30,
  horas_limite_pago: 24,
  imagen_url: "",
  ingreso_proyectado_total: 5000000,
};

// ------------------------------------------------------
// FUNCIONES AUXILIARES
// ------------------------------------------------------

async function cargarPagina(
  lotes = [lotePrueba],
) {
  mocks.obtenerLotes.mockResolvedValue(lotes);
  mocks.obtenerCategorias.mockResolvedValue(categorias);

  render(<MyCropsPage />);

  if (lotes.length > 0) {
    await screen.findByText(lotes[0].producto);
  } else {
    await screen.findByText("Sin lotes registrados");
  }
}

function obtenerFila(nombre: string) {
  return screen.getByRole("row", {
    name: new RegExp(nombre, "i"),
  });
}

// ------------------------------------------------------
// CONFIGURACIÓN
// ------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks();

  mocks.obtenerLotes.mockResolvedValue([lotePrueba]);
  mocks.obtenerCategorias.mockResolvedValue(categorias);

  mocks.registrarLote.mockResolvedValue({
    id: 20,
  });

  mocks.editarLoteApi.mockResolvedValue({
    id: 10,
  });

  mocks.eliminarLoteApi.mockResolvedValue({
    eliminado: true,
  });

  mocks.actualizarEstadoCultivo.mockResolvedValue({
    ok: true,
  });

  mocks.crearIncidencia.mockResolvedValue({
    id: 1,
  });

  mocks.confirmar.mockResolvedValue(true);
  mocks.avisar.mockResolvedValue(undefined);

  mocks.mensajeError.mockReturnValue("Error de prueba");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// ------------------------------------------------------
// PRUEBAS DE MY CROPS PAGE
// ------------------------------------------------------

describe("MyCropsPage", () => {
  // 1
  it("renderiza el título y la tabla de cultivos", async () => {
    await cargarPagina();

    expect(
      screen.getByRole("heading", {
        name: "Mis Cultivos",
      }),
    ).toBeTruthy();

    expect(
      screen.getByText("Mis Lotes / Cultivos"),
    ).toBeTruthy();

    expect(
      screen.getByRole("button", {
        name: /Nuevo Lote/i,
      }),
    ).toBeTruthy();
  });

  // 2
  it("muestra los datos del lote", async () => {
    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    expect(within(fila).getByText("Tomate Chonto")).toBeTruthy();
    expect(within(fila).getByText("Hortaliza")).toBeTruthy();
    expect(within(fila).getByText("Siembra")).toBeTruthy();
    expect(within(fila).getByText("Activo")).toBeTruthy();
    expect(within(fila).getByText("2.000 kg")).toBeTruthy();
  });

  // 3
  it("muestra el mensaje cuando no hay lotes", async () => {
    await cargarPagina([]);

    expect(
      screen.getByText("Sin lotes registrados"),
    ).toBeTruthy();
  });

  // 4
  it("filtra los lotes por nombre", async () => {
    await cargarPagina([lotePrueba, otroLote]);

    fireEvent.change(
      screen.getByPlaceholderText("Buscar cultivo..."),
      {
        target: {
          value: "Papa",
        },
      },
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /Filtrar/i,
      }),
    );

    await waitFor(() => {
      expect(screen.getByText("Papa Criolla")).toBeTruthy();
      expect(screen.queryByText("Tomate Chonto")).toBeNull();
    });
  });

  // 5
  it("muestra el formulario para crear un lote", async () => {
    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Nuevo Lote/i,
      }),
    );

    expect(
      screen.getByPlaceholderText("Ej: Tomate Chonto"),
    ).toBeTruthy();

    expect(
      screen.getByPlaceholderText("Ej: 2000"),
    ).toBeTruthy();
  });

  // 6
  it("cierra el formulario al pulsar cancelar", async () => {
    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Nuevo Lote/i,
      }),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /Cancelar/i,
      }),
    );

    expect(
      screen.queryByPlaceholderText("Ej: Tomate Chonto"),
    ).toBeNull();
  });

  // 7
  it("valida que el producto y la cantidad sean obligatorios", async () => {
    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Nuevo Lote/i,
      }),
    );

    const formulario = screen
      .getByPlaceholderText("Ej: Tomate Chonto")
      .closest("form");

    expect(formulario).toBeTruthy();

    fireEvent.submit(formulario!);

    expect(
      await screen.findByText(
        "Producto y cantidad son obligatorios.",
      ),
    ).toBeTruthy();

    expect(mocks.registrarLote).not.toHaveBeenCalled();
  });

  // 8
  it("valida que el plazo de pago requiera un anticipo", async () => {
    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Nuevo Lote/i,
      }),
    );

    fireEvent.change(
      screen.getByPlaceholderText("Ej: Tomate Chonto"),
      {
        target: {
          value: "Zanahoria",
        },
      },
    );

    fireEvent.change(
      screen.getByPlaceholderText("Ej: 2000"),
      {
        target: {
          value: "1000",
        },
      },
    );

    fireEvent.change(
      screen.getByPlaceholderText(/24/),
      {
        target: {
          value: "24",
        },
      },
    );

    const formulario = screen
      .getByPlaceholderText("Ej: Tomate Chonto")
      .closest("form");

    fireEvent.submit(formulario!);

    expect(
      await screen.findByText(
        /primero define el % de anticipo/i,
      ),
    ).toBeTruthy();

    expect(mocks.registrarLote).not.toHaveBeenCalled();
  });

  // 9
  it("registra un lote correctamente", async () => {
    await cargarPagina();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Nuevo Lote/i,
      }),
    );

    fireEvent.change(
      screen.getByPlaceholderText("Ej: Tomate Chonto"),
      {
        target: {
          value: "Zanahoria",
        },
      },
    );

    fireEvent.change(
      screen.getByPlaceholderText("Ej: 2000"),
      {
        target: {
          value: "1000",
        },
      },
    );

    const formulario = screen
      .getByPlaceholderText("Ej: Tomate Chonto")
      .closest("form");

    fireEvent.submit(formulario!);

    await waitFor(() => {
      expect(mocks.registrarLote).toHaveBeenCalledWith(
        expect.objectContaining({
          producto: "Zanahoria",
          cantidad: 1000,
          productor_id: 1,
        }),
      );
    });
  });

  // 10
  it("abre el formulario con los datos del lote para editar", async () => {
    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    fireEvent.click(
      within(fila).getByRole("button", {
        name: "Editar",
      }),
    );

    expect(
      screen.getByDisplayValue("Tomate Chonto"),
    ).toBeTruthy();

    expect(
      screen.getByDisplayValue("2000"),
    ).toBeTruthy();

    expect(
      screen.getByDisplayValue("2500"),
    ).toBeTruthy();
  });

  // 11
  it("actualiza un lote existente", async () => {
    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    fireEvent.click(
      within(fila).getByRole("button", {
        name: "Editar",
      }),
    );

    fireEvent.change(
      screen.getByDisplayValue("Tomate Chonto"),
      {
        target: {
          value: "Tomate Cherry",
        },
      },
    );

    const formulario = screen
      .getByDisplayValue("Tomate Cherry")
      .closest("form");

    expect(formulario).toBeTruthy();

    fireEvent.submit(formulario!);

    await waitFor(() => {
      expect(mocks.editarLoteApi).toHaveBeenCalledWith(
        10,
        expect.objectContaining({
          producto: "Tomate Cherry",
          cantidad: 2000,
        }),
      );
    });
  });

  // 12
  it("avanza el estado del cultivo cuando se confirma", async () => {
    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    fireEvent.click(
      within(fila).getByTitle("Marcar como 'Crecimiento'"),
    );

    await waitFor(() => {
      expect(mocks.confirmar).toHaveBeenCalled();
      expect(mocks.actualizarEstadoCultivo).toHaveBeenCalledWith(
        10,
        "Crecimiento",
      );
    });
  });

  // 13
  it("no avanza el estado si se cancela la confirmación", async () => {
    mocks.confirmar.mockResolvedValue(false);

    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    fireEvent.click(
      within(fila).getByTitle("Marcar como 'Crecimiento'"),
    );

    await waitFor(() => {
      expect(mocks.confirmar).toHaveBeenCalled();
    });

    expect(
      mocks.actualizarEstadoCultivo,
    ).not.toHaveBeenCalled();
  });

  // 14
  it("permite abrir el formulario de incidencias", async () => {
    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    fireEvent.click(
      within(fila).getByTitle(
        "Reportar plaga/helada/etc.",
      ),
    );

    expect(
      screen.getByRole("dialog", {
        name: /Reportar Incidencia/i,
      }),
    ).toBeTruthy();
  });

  // 15
  it("valida que la descripción de incidencia no esté vacía", async () => {
    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    fireEvent.click(
      within(fila).getByTitle(
        "Reportar plaga/helada/etc.",
      ),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /Reportar y Notificar/i,
      }),
    );

    expect(
      await screen.findByText("Describe qué pasó."),
    ).toBeTruthy();

    expect(mocks.crearIncidencia).not.toHaveBeenCalled();
  });

  // 16
  it("registra una incidencia correctamente", async () => {
    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    fireEvent.click(
      within(fila).getByTitle(
        "Reportar plaga/helada/etc.",
      ),
    );

    fireEvent.change(
      screen.getByPlaceholderText(/pasó y cómo afecta/i),
      {
        target: {
          value: "Se detectó una plaga en el cultivo.",
        },
      },
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /Reportar y Notificar/i,
      }),
    );

    await waitFor(() => {
      expect(mocks.crearIncidencia).toHaveBeenCalledWith({
        lote_id: 10,
        tipo: "Plaga",
        descripcion: "Se detectó una plaga en el cultivo.",
      });
    });
  });

  // 17
  it("elimina un lote cuando se confirma", async () => {
    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    fireEvent.click(
      within(fila).getByRole("button", {
        name: "Eliminar",
      }),
    );

    await waitFor(() => {
      expect(mocks.confirmar).toHaveBeenCalled();
      expect(mocks.eliminarLoteApi).toHaveBeenCalledWith(10);
    });
  });

  // 18
  it("no elimina el lote cuando se cancela la confirmación", async () => {
    mocks.confirmar.mockResolvedValue(false);

    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    fireEvent.click(
      within(fila).getByRole("button", {
        name: "Eliminar",
      }),
    );

    await waitFor(() => {
      expect(mocks.confirmar).toHaveBeenCalled();
    });

    expect(mocks.eliminarLoteApi).not.toHaveBeenCalled();
  });

  // 19
  it("avisa cuando el lote tiene reservas asociadas", async () => {
    mocks.eliminarLoteApi.mockResolvedValue({
      eliminado: false,
    });

    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    fireEvent.click(
      within(fila).getByRole("button", {
        name: "Eliminar",
      }),
    );

    await waitFor(() => {
      expect(mocks.avisar).toHaveBeenCalled();
    });
  });

  // 20
  it("maneja errores al eliminar un lote", async () => {
    mocks.eliminarLoteApi.mockRejectedValue(
      new Error("Error de prueba"),
    );

    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    fireEvent.click(
      within(fila).getByRole("button", {
        name: "Eliminar",
      }),
    );

    await waitFor(() => {
      expect(mocks.avisar).toHaveBeenCalled();
    });
  });

  // 21
  it("muestra el siguiente estado para un cultivo en crecimiento", async () => {
    await cargarPagina([otroLote]);

    const fila = obtenerFila("Papa Criolla");

    expect(
      within(fila).getByTitle("Marcar como 'Listo'"),
    ).toBeTruthy();
  });

  // 22
  it("no muestra avance para un cultivo cosechado", async () => {
    const loteCosechado = {
      ...lotePrueba,
      estado_cultivo: "Cosechado",
    };

    await cargarPagina([loteCosechado]);

    const fila = obtenerFila("Tomate Chonto");

    expect(
      within(fila).queryByTitle(/Marcar como/),
    ).toBeNull();
  });

  // 23
  it("muestra el estado inactivo del lote", async () => {
    const loteInactivo = {
      ...lotePrueba,
      estado: "Inactivo",
    };

    await cargarPagina([loteInactivo]);

    const fila = obtenerFila("Tomate Chonto");

    expect(
      within(fila).getByText("Inactivo"),
    ).toBeTruthy();
  });

  // 24
  it("muestra y permite cerrar una alerta de error", async () => {
    mocks.actualizarEstadoCultivo.mockRejectedValue(
      new Error("Error de prueba"),
    );

    await cargarPagina();

    const fila = obtenerFila("Tomate Chonto");

    fireEvent.click(
      within(fila).getByTitle("Marcar como 'Crecimiento'"),
    );

    expect(
      await screen.findByText(
        /No se pudo actualizar el estado del cultivo/i,
      ),
    ).toBeTruthy();

    const alerta = screen.getByRole("alert");

    fireEvent.click(
      within(alerta).getByRole("button", {
        name: "Cerrar alerta",
      }),
    );
  });

  // 25
  it("carga los lotes y las categorías del productor", async () => {
    await cargarPagina();

    expect(mocks.obtenerLotes).toHaveBeenCalledWith({
      productor_id: 1,
    });

    expect(mocks.obtenerCategorias).toHaveBeenCalled();
  });
});
