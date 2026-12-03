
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

import LotsAdminPage from "../src/pages/admin/LotsAdminPage";
import type { Lote, Categoria, Usuario } from "../src/types";

import * as api from "../src/services/api";

// --------------------------------------------------
// MOCKS
// --------------------------------------------------

const { confirmarMock } = vi.hoisted(() => ({
  confirmarMock: vi.fn(),
}));

vi.mock("../src/services/api", () => ({
  obtenerLotes: vi.fn(),
  obtenerCategorias: vi.fn(),
  obtenerUsuarios: vi.fn(),
  eliminarLoteApi: vi.fn(),
  registrarLote: vi.fn(),
  editarLoteApi: vi.fn(),
}));

vi.mock("../src/context/dialogosContexto", () => ({
  useDialogos: () => ({
    confirmar: confirmarMock,
  }),
}));

vi.mock("../src/components/common/Alert", () => ({
  default: ({
    type,
    message,
    onClose,
  }: {
    type?: string;
    message?: string;
    onClose?: () => void;
  }) =>
    message ? (
      <div role="alert" data-type={type}>
        <span>{message}</span>
        <button type="button" onClick={onClose}>
          Cerrar alerta
        </button>
      </div>
    ) : null,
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
      <section role="dialog" aria-label={title}>
        {children}
      </section>
    ) : null,
}));

// --------------------------------------------------
// DATOS DE PRUEBA
// --------------------------------------------------

const lotesPrueba = [
  {
    id: 1,
    producto: "Tomate",
    categoria: "Hortaliza",
    productor: "Carlos",
    productor_id: 10,
    cantidad: 100,
    fecha_cosecha: "2026-12-20",
    estado: "Activo",
  },
  {
    id: 2,
    producto: "Papa",
    categoria: "Tubérculo",
    productor: "María",
    productor_id: 11,
    cantidad: 200,
    fecha_cosecha: "2026-12-25",
    estado: "Agotado",
  },
] as unknown as Lote[];

const categoriasPrueba = [
  { nombre: "Hortaliza" },
  { nombre: "Tubérculo" },
] as Categoria[];

const usuariosPrueba = [
  {
    id: 10,
    nombre: "Carlos",
    rol: "Productor",
  },
  {
    id: 11,
    nombre: "María",
    rol: "Productor",
  },
  {
    id: 12,
    nombre: "Administrador",
    rol: "Administrador",
  },
] as Usuario[];

// --------------------------------------------------
// FUNCIONES AUXILIARES
// --------------------------------------------------

const cargarMocks = () => {
  vi.mocked(api.obtenerLotes).mockResolvedValue(lotesPrueba);
  vi.mocked(api.obtenerCategorias).mockResolvedValue(categoriasPrueba);
  vi.mocked(api.obtenerUsuarios).mockResolvedValue(usuariosPrueba);

  vi.mocked(api.eliminarLoteApi).mockResolvedValue(undefined);
  vi.mocked(api.registrarLote).mockResolvedValue(lotesPrueba[0]!);
  vi.mocked(api.editarLoteApi).mockResolvedValue(lotesPrueba[0]!);
};

const renderPagina = () => render(<LotsAdminPage />);

const obtenerPrimerElemento = <T,>(
  elementos: T[],
  mensaje: string
): T => {
  const elemento = elementos[0];

  if (elemento === undefined) {
    throw new Error(mensaje);
  }

  return elemento;
};

const esperarLote = async (nombre: string) => {
  const coincidencias = await screen.findAllByText(nombre);
  expect(coincidencias.length).toBeGreaterThan(0);
  return coincidencias;
};

const obtenerFormulario = (): HTMLFormElement => {
  const dialogo = screen.getByRole("dialog");
  const formulario = dialogo.querySelector("form");

  if (!(formulario instanceof HTMLFormElement)) {
    throw new Error("No se encontró el formulario del modal");
  }

  return formulario;
};

const editarPrimerLote = async () => {
  const botones = screen.getAllByRole("button", {
    name: "Editar",
  });

  const boton = obtenerPrimerElemento(
    botones,
    "No se encontró el botón Editar"
  );

  fireEvent.click(boton);
};

// --------------------------------------------------
// CONFIGURACIÓN
// --------------------------------------------------

afterEach(() => {
  cleanup();
});

describe("LotsAdminPage - Administración de lotes", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();

    cargarMocks();

    confirmarMock.mockResolvedValue(true);
  });

  // --------------------------------------------------
  // CARGA INICIAL
  // --------------------------------------------------

  it("carga los lotes, categorías y productores", async () => {
    renderPagina();

    await esperarLote("Tomate");
    await esperarLote("Papa");

    expect(api.obtenerLotes).toHaveBeenCalled();
    expect(api.obtenerCategorias).toHaveBeenCalled();
    expect(api.obtenerUsuarios).toHaveBeenCalled();
  });

  it("muestra las estadísticas de los lotes", async () => {
    renderPagina();

    await esperarLote("Tomate");

    expect(screen.getByText("300 kg")).toBeTruthy();
    expect(screen.getByText("Lotes totales")).toBeTruthy();
    expect(screen.getByText("Activos")).toBeTruthy();
    expect(screen.getByText("Kg Totales")).toBeTruthy();
    expect(screen.getByText("Categorías")).toBeTruthy();
  });

  it("muestra mensaje cuando no hay lotes", async () => {
    vi.mocked(api.obtenerLotes).mockResolvedValue([]);

    renderPagina();

    expect(
      await screen.findByText(
        "No se encontraron lotes registrados."
      )
    ).toBeTruthy();
  });

  it("muestra mensaje de error cuando falla alguna carga", async () => {
    vi.mocked(api.obtenerLotes).mockRejectedValue(
      new Error("Error de conexión")
    );

    renderPagina();

    expect(
      await screen.findByText(
        "Algunos datos no pudieron cargarse."
      )
    ).toBeTruthy();
  });

  it("filtra los usuarios y conserva solamente productores", async () => {
    renderPagina();

    await esperarLote("Tomate");

    fireEvent.click(
      screen.getByRole("button", {
        name: "+ Nuevo Lote",
      })
    );

    const selector = screen.getByLabelText("Productor");

    expect(selector.querySelectorAll("option")).toHaveLength(3);

    expect(
      screen.queryByRole("option", {
        name: "Administrador",
      })
    ).toBeNull();
  });

  // --------------------------------------------------
  // BÚSQUEDA Y FILTROS
  // --------------------------------------------------

  it("busca lotes por nombre del producto", async () => {
    renderPagina();

    await esperarLote("Tomate");

    fireEvent.change(
      screen.getByPlaceholderText("Buscar producto..."),
      {
        target: { value: "Papa" },
      }
    );

    expect(screen.getByText("Papa")).toBeTruthy();
    expect(screen.queryByText("Tomate")).toBeNull();
  });

  it("busca lotes por nombre del productor", async () => {
    renderPagina();

    await esperarLote("Tomate");

    fireEvent.change(
      screen.getByPlaceholderText("Buscar producto..."),
      {
        target: { value: "María" },
      }
    );

    expect(screen.getByText("Papa")).toBeTruthy();
    expect(screen.queryByText("Tomate")).toBeNull();
  });

  it("filtra por categoría", async () => {
    renderPagina();

    await esperarLote("Tomate");

    fireEvent.change(
      screen.getByDisplayValue("Todas las categorías"),
      {
        target: { value: "Tubérculo" },
      }
    );

    expect(screen.getByText("Papa")).toBeTruthy();
    expect(screen.queryByText("Tomate")).toBeNull();
  });

  it("filtra por estado", async () => {
    renderPagina();

    await esperarLote("Tomate");

    fireEvent.change(
      screen.getByDisplayValue("Todos los estados"),
      {
        target: { value: "Activo" },
      }
    );

    expect(screen.getByText("Tomate")).toBeTruthy();
    expect(screen.queryByText("Papa")).toBeNull();
  });

  it("limpia todos los filtros", async () => {
    renderPagina();

    await esperarLote("Tomate");

    fireEvent.change(
      screen.getByPlaceholderText("Buscar producto..."),
      {
        target: { value: "Papa" },
      }
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Limpiar",
      })
    );

    expect(screen.getByText("Tomate")).toBeTruthy();
    expect(screen.getByText("Papa")).toBeTruthy();
  });

  // --------------------------------------------------
  // MODAL
  // --------------------------------------------------

  it("abre el modal para crear un lote", async () => {
    renderPagina();

    await esperarLote("Tomate");

    fireEvent.click(
      screen.getByRole("button", {
        name: "+ Nuevo Lote",
      })
    );

    expect(
      screen.getByRole("dialog", {
        name: "Nuevo Lote",
      })
    ).toBeTruthy();
  });

  it("abre el modal con los datos del lote seleccionado", async () => {
    renderPagina();

    await esperarLote("Tomate");

    await editarPrimerLote();

    expect(
      screen.getByRole("dialog", {
        name: "Editar Lote",
      })
    ).toBeTruthy();

    expect(screen.getByDisplayValue("Tomate")).toBeTruthy();
    expect(screen.getByDisplayValue("100")).toBeTruthy();
  });

  it("cierra el modal al cancelar", async () => {
    renderPagina();

    await esperarLote("Tomate");

    fireEvent.click(
      screen.getByRole("button", {
        name: "+ Nuevo Lote",
      })
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Cancelar",
      })
    );

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // --------------------------------------------------
  // CREACIÓN
  // --------------------------------------------------

  it("crea correctamente un lote", async () => {
    renderPagina();

    await esperarLote("Tomate");

    fireEvent.click(
      screen.getByRole("button", {
        name: "+ Nuevo Lote",
      })
    );

    fireEvent.change(
      screen.getByLabelText("Nombre del producto"),
      {
        target: { value: "Zanahoria" },
      }
    );

    fireEvent.change(
      screen.getByLabelText("Cantidad total (kg)"),
      {
        target: { value: "300" },
      }
    );

    fireEvent.submit(obtenerFormulario());

    await waitFor(() => {
      expect(api.registrarLote).toHaveBeenCalledWith(
        expect.objectContaining({
          producto: "Zanahoria",
          cantidad: 300,
          categoria: "Hortaliza",
          productor_id: 10,
          estado: "Activo",
        })
      );
    });
  });

  it("rechaza un lote sin producto", async () => {
    renderPagina();

    await esperarLote("Tomate");

    fireEvent.click(
      screen.getByRole("button", {
        name: "+ Nuevo Lote",
      })
    );

    fireEvent.change(
      screen.getByLabelText("Cantidad total (kg)"),
      {
        target: { value: "100" },
      }
    );

    fireEvent.submit(obtenerFormulario());

    expect(
      await screen.findByText(
        "Producto y cantidad son obligatorios."
      )
    ).toBeTruthy();

    expect(api.registrarLote).not.toHaveBeenCalled();
  });

  it("rechaza una cantidad menor que uno", async () => {
    renderPagina();

    await esperarLote("Tomate");

    fireEvent.click(
      screen.getByRole("button", {
        name: "+ Nuevo Lote",
      })
    );

    fireEvent.change(
      screen.getByLabelText("Nombre del producto"),
      {
        target: { value: "Cebolla" },
      }
    );

    fireEvent.change(
      screen.getByLabelText("Cantidad total (kg)"),
      {
        target: { value: "0" },
      }
    );

    fireEvent.submit(obtenerFormulario());

    expect(
      await screen.findByText(
        "Producto y cantidad son obligatorios."
      )
    ).toBeTruthy();

    expect(api.registrarLote).not.toHaveBeenCalled();
  });

  // --------------------------------------------------
  // EDICIÓN
  // --------------------------------------------------

  it("actualiza correctamente un lote", async () => {
    renderPagina();

    await esperarLote("Tomate");

    await editarPrimerLote();

    fireEvent.change(
      screen.getByLabelText("Nombre del producto"),
      {
        target: { value: "Tomate mejorado" },
      }
    );

    fireEvent.submit(obtenerFormulario());

    await waitFor(() => {
      expect(api.editarLoteApi).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          producto: "Tomate mejorado",
          cantidad: 100,
        })
      );
    });

    expect(api.registrarLote).not.toHaveBeenCalled();
  });

  // --------------------------------------------------
  // ELIMINACIÓN
  // --------------------------------------------------

  it("elimina un lote después de confirmar", async () => {
    renderPagina();

    await esperarLote("Tomate");

    const botones = screen.getAllByRole("button", {
      name: "Eliminar",
    });

    fireEvent.click(
      obtenerPrimerElemento(
        botones,
        "No se encontró el botón Eliminar"
      )
    );

    await waitFor(() => {
      expect(confirmarMock).toHaveBeenCalled();
      expect(api.eliminarLoteApi).toHaveBeenCalledWith(1);
    });
  });

  it("no elimina un lote cuando se cancela la confirmación", async () => {
    confirmarMock.mockResolvedValue(false);

    renderPagina();

    await esperarLote("Tomate");

    const botones = screen.getAllByRole("button", {
      name: "Eliminar",
    });

    fireEvent.click(
      obtenerPrimerElemento(
        botones,
        "No se encontró el botón Eliminar"
      )
    );

    await waitFor(() => {
      expect(confirmarMock).toHaveBeenCalled();
    });

    expect(api.eliminarLoteApi).not.toHaveBeenCalled();
  });

  it("muestra un error cuando falla la eliminación", async () => {
    vi.mocked(api.eliminarLoteApi).mockRejectedValueOnce(
      new Error("No se pudo eliminar")
    );

    renderPagina();

    await esperarLote("Tomate");

    const botones = screen.getAllByRole("button", {
      name: "Eliminar",
    });

    fireEvent.click(
      obtenerPrimerElemento(
        botones,
        "No se encontró el botón Eliminar"
      )
    );

    // Esperar a que se ejecute la confirmación y la eliminación.
    await waitFor(() => {
      expect(confirmarMock).toHaveBeenCalled();
      expect(api.eliminarLoteApi).toHaveBeenCalledWith(1);
    });

    // El componente presenta el mensaje en español.
    const errorMessage = await screen.findByText(
      "No se pudo eliminar"
    );

    expect(errorMessage).toBeTruthy();
  });

  // --------------------------------------------------
  // ERRORES AL GUARDAR
  // --------------------------------------------------

  it("muestra un error cuando falla la creación", async () => {
    vi.mocked(api.registrarLote).mockRejectedValue(
      new Error("Error del servidor")
    );

    renderPagina();

    await esperarLote("Tomate");

    fireEvent.click(
      screen.getByRole("button", {
        name: "+ Nuevo Lote",
      })
    );

    fireEvent.change(
      screen.getByLabelText("Nombre del producto"),
      {
        target: { value: "Lechuga" },
      }
    );

    fireEvent.change(
      screen.getByLabelText("Cantidad total (kg)"),
      {
        target: { value: "50" },
      }
    );

    fireEvent.submit(obtenerFormulario());

    expect(
      await screen.findByText("Error del servidor")
    ).toBeTruthy();
  });

  it("muestra un error cuando falla la edición", async () => {
    vi.mocked(api.editarLoteApi).mockRejectedValue(
      new Error("Error al actualizar")
    );

    renderPagina();

    await esperarLote("Tomate");

    await editarPrimerLote();

    fireEvent.change(
      screen.getByLabelText("Nombre del producto"),
      {
        target: { value: "Tomate actualizado" },
      }
    );

    fireEvent.submit(obtenerFormulario());

    expect(
      await screen.findByText("Error al actualizar")
    ).toBeTruthy();
  });

  it("permite cerrar las alertas", async () => {
    vi.mocked(api.obtenerLotes).mockRejectedValue(
      new Error("Error")
    );

    renderPagina();

    const alertas = await screen.findAllByRole("alert");

    const primeraAlerta = obtenerPrimerElemento(
      alertas,
      "No se encontró ninguna alerta"
    );

    const botonCerrar = within(primeraAlerta).getByRole(
      "button",
      {
        name: "Cerrar alerta",
      }
    );

    fireEvent.click(botonCerrar);

    await waitFor(() => {
      expect(primeraAlerta.isConnected).toBe(false);
    });
  });
});
