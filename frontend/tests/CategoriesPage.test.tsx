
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

import CategoriesPage from "../src/pages/admin/CategoriesPage";
import * as api from "../src/services/api";
import type { Categoria } from "../src/types";

// ==================================================
// MOCKS
// ==================================================

const { confirmarMock } = vi.hoisted(() => ({
  confirmarMock: vi.fn(),
}));

vi.mock("../src/services/api", () => ({
  obtenerCategorias: vi.fn(),
  registrarCategoria: vi.fn(),
  editarCategoriaApi: vi.fn(),
  eliminarCategoriaApi: vi.fn(),
  obtenerLotesPorCategoria: vi.fn(),
}));

vi.mock("../src/context/dialogosContexto", () => ({
  useDialogos: () => ({
    confirmar: confirmarMock,
  }),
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
    message,
    onClose,
  }: {
    message: string;
    onClose: () => void;
  }) =>
    message ? (
      <div role="alert">
        <span>{message}</span>
        <button type="button" onClick={onClose}>
          Cerrar alerta
        </button>
      </div>
    ) : null,
}));

// ==================================================
// DATOS DE PRUEBA
// ==================================================

const categoriasPrueba = [
  { nombre: "Frutas" },
  { nombre: "Verduras" },
  { nombre: "Cereales" },
] as Categoria[];

const lotesPorCategoria: Record<string, unknown[]> = {
  Frutas: [{ id: 1 }, { id: 2 }, { id: 3 }],
  Verduras: [{ id: 4 }, { id: 5 }],
  Cereales: [{ id: 6 }],
};

// ==================================================
// HELPERS
// ==================================================

const cargarMocks = () => {
  vi.mocked(api.obtenerCategorias).mockResolvedValue(
    categoriasPrueba
  );

  vi.mocked(api.obtenerLotesPorCategoria).mockImplementation(
    async (nombre: string) =>
      (lotesPorCategoria[nombre] || []) as never
  );

  vi.mocked(api.registrarCategoria).mockResolvedValue({
    nombre: "Nueva categoría",
  } as Categoria);

  vi.mocked(api.editarCategoriaApi).mockResolvedValue({
    nombre: "Categoría editada",
  } as Categoria);

  vi.mocked(api.eliminarCategoriaApi).mockResolvedValue(
    undefined
  );

  confirmarMock.mockResolvedValue(true);
};

const renderPagina = () => {
  return render(<CategoriesPage />);
};

const obtenerTablaBody = () => {
  const tabla = screen.getByRole("table");
  const tbody = tabla.querySelector("tbody");

  if (!tbody) {
    throw new Error("No se encontró el cuerpo de la tabla");
  }

  return tbody;
};

const obtenerFila = (nombre: string) => {
  const filas = Array.from(
    obtenerTablaBody().querySelectorAll("tr")
  );

  const fila = filas.find((tr) =>
    tr.textContent?.includes(nombre)
  );

  if (!fila) {
    throw new Error(
      `No se encontró la categoría ${nombre}`
    );
  }

  return fila;
};

const esperarCarga = async () => {
  await screen.findByText("3 lotes");
};

const obtenerBuscador = () => {
  return screen.getByRole("textbox", {
    name: /Buscar categor/i,
  });
};

const abrirModalCrear = async () => {
  await esperarCarga();

  fireEvent.click(
    screen.getByRole("button", {
      name: /Nueva Categoría/i,
    })
  );

  return screen.getByRole("dialog");
};

const obtenerCampoNombre = () => {
  const dialogo = screen.getByRole("dialog");
  const campo = dialogo.querySelector("input");

  if (!campo) {
    throw new Error("No se encontró el campo de nombre");
  }

  return campo;
};

const enviarFormulario = () => {
  const dialogo = screen.getByRole("dialog");
  const formulario = dialogo.querySelector("form");

  if (!formulario) {
    throw new Error("No se encontró el formulario");
  }

  fireEvent.submit(formulario);
};

// ==================================================
// CONFIGURACIÓN
// ==================================================

beforeEach(() => {
  vi.clearAllMocks();
  cargarMocks();
});

afterEach(() => {
  cleanup();
});

// ==================================================
// CARGA DE CATEGORÍAS
// ==================================================

describe("CategoriesPage - Carga de categorías", () => {
  it("debe mostrar las categorías obtenidas desde la API", async () => {
    renderPagina();

    await esperarCarga();

    const contenido = obtenerTablaBody().textContent;

    expect(contenido).toContain("Frutas");
    expect(contenido).toContain("Verduras");
    expect(contenido).toContain("Cereales");
  });

  it("debe mostrar las estadísticas de categorías y lotes", async () => {
    renderPagina();

    await esperarCarga();

    expect(screen.getByText("3 lotes")).toBeTruthy();
    expect(screen.getByText("2 lotes")).toBeTruthy();
    expect(screen.getByText("1 lote")).toBeTruthy();
  });

  it("debe asignar cero lotes cuando falla la consulta de una categoría", async () => {
    vi.mocked(
      api.obtenerLotesPorCategoria
    ).mockImplementation(async (nombre) => {
      if (nombre === "Frutas") {
        throw new Error("Error al consultar lotes");
      }

      return (lotesPorCategoria[nombre] || []) as never;
    });

    renderPagina();

    await screen.findByText("0 lotes");

    expect(
      obtenerTablaBody().textContent
    ).toContain("Frutas");
  });

  it("debe mostrar un mensaje cuando no existen categorías", async () => {
    vi.mocked(api.obtenerCategorias).mockResolvedValue([]);

    renderPagina();

    expect(
      await screen.findByText(
        "No hay categorías registradas."
      )
    ).toBeTruthy();
  });

  it("debe normalizar una respuesta que no sea un arreglo", async () => {
    vi.mocked(api.obtenerCategorias).mockResolvedValue(
      null as never
    );

    renderPagina();

    expect(
      await screen.findByText(
        "No hay categorías registradas."
      )
    ).toBeTruthy();
  });

  it("debe mostrar una alerta cuando falla la carga de categorías", async () => {
    vi.mocked(api.obtenerCategorias).mockRejectedValue(
      new Error("Error de conexión")
    );

    renderPagina();

    expect(
      await screen.findByRole("alert")
    ).toBeTruthy();
  });
});

// ==================================================
// BÚSQUEDA
// ==================================================

describe("CategoriesPage - Búsqueda", () => {
  it("debe filtrar categorías por nombre", async () => {
    renderPagina();

    await esperarCarga();

    const buscador = obtenerBuscador();

    fireEvent.change(buscador, {
      target: { value: "Frutas" },
    });

    await waitFor(() => {
      const contenido = obtenerTablaBody().textContent;

      expect(contenido).toContain("Frutas");
      expect(contenido).not.toContain("Verduras");
      expect(contenido).not.toContain("Cereales");
    });
  });

  it("debe permitir búsquedas sin distinguir mayúsculas y minúsculas", async () => {
    renderPagina();

    await esperarCarga();

    const buscador = obtenerBuscador();

    fireEvent.change(buscador, {
      target: { value: "frutas" },
    });

    await waitFor(() => {
      expect(
        obtenerTablaBody().textContent
      ).toContain("Frutas");

      expect(
        obtenerTablaBody().textContent
      ).not.toContain("Verduras");
    });
  });

  it("debe mostrar un mensaje cuando no hay coincidencias", async () => {
    renderPagina();

    await esperarCarga();

    const buscador = obtenerBuscador();

    fireEvent.change(buscador, {
      target: { value: "Categoría inexistente" },
    });

    expect(
      await screen.findByText(
        "No hay categorías registradas."
      )
    ).toBeTruthy();
  });

  it("debe mostrar nuevamente todas las categorías al limpiar la búsqueda", async () => {
    renderPagina();

    await esperarCarga();

    const buscador = obtenerBuscador();

    fireEvent.change(buscador, {
      target: { value: "Frutas" },
    });

    await waitFor(() => {
      expect(
        obtenerTablaBody().textContent
      ).not.toContain("Verduras");
    });

    fireEvent.change(buscador, {
      target: { value: "" },
    });

    await waitFor(() => {
      const contenido = obtenerTablaBody().textContent;

      expect(contenido).toContain("Frutas");
      expect(contenido).toContain("Verduras");
      expect(contenido).toContain("Cereales");
    });
  });
});

// ==================================================
// MODAL
// ==================================================

describe("CategoriesPage - Modal", () => {
  it("debe abrir el modal para crear una categoría", async () => {
    renderPagina();

    const dialogo = await abrirModalCrear();

    expect(dialogo).toBeTruthy();
  });

  it("debe cerrar el modal al cancelar", async () => {
    renderPagina();

    await abrirModalCrear();

    fireEvent.click(
      screen.getByRole("button", {
        name: /Cancelar/i,
      })
    );

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("debe abrir el modal de edición con el nombre de la categoría", async () => {
    renderPagina();

    await esperarCarga();

    const fila = obtenerFila("Frutas");

    fireEvent.click(
      within(fila).getByRole("button", {
        name: /Editar/i,
      })
    );

    expect(screen.getByRole("dialog")).toBeTruthy();

    expect(
      (obtenerCampoNombre() as HTMLInputElement).value
    ).toBe("Frutas");
  });
});

// ==================================================
// CREAR CATEGORÍA
// ==================================================

describe("CategoriesPage - Crear categoría", () => {
  it("debe registrar una categoría correctamente", async () => {
    renderPagina();

    await abrirModalCrear();

    fireEvent.change(obtenerCampoNombre(), {
      target: { value: "  Nuevas frutas  " },
    });

    enviarFormulario();

    await waitFor(() => {
      expect(api.registrarCategoria).toHaveBeenCalledWith({
        nombre: "Nuevas frutas",
      });
    });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("debe mostrar una alerta cuando falla el registro", async () => {
    vi.mocked(api.registrarCategoria).mockRejectedValue(
      new Error("No fue posible registrar")
    );

    renderPagina();

    await abrirModalCrear();

    fireEvent.change(obtenerCampoNombre(), {
      target: { value: "Nueva categoría" },
    });

    enviarFormulario();

    const dialogo = screen.getByRole("dialog");

    expect(
      await within(dialogo).findByRole("alert")
    ).toBeTruthy();
  });
});

// ==================================================
// EDITAR CATEGORÍA
// ==================================================

describe("CategoriesPage - Editar categoría", () => {
  const abrirEdicion = async () => {
    await esperarCarga();

    const fila = obtenerFila("Frutas");

    fireEvent.click(
      within(fila).getByRole("button", {
        name: /Editar/i,
      })
    );
  };

  it("debe actualizar una categoría correctamente", async () => {
    renderPagina();

    await abrirEdicion();

    fireEvent.change(obtenerCampoNombre(), {
      target: { value: "Frutas tropicales" },
    });

    enviarFormulario();

    await waitFor(() => {
      expect(api.editarCategoriaApi).toHaveBeenCalledWith(
        "Frutas",
        "Frutas tropicales"
      );
    });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("debe mostrar una alerta cuando falla la edición", async () => {
    vi.mocked(api.editarCategoriaApi).mockRejectedValue(
      new Error("Error al editar")
    );

    renderPagina();

    await abrirEdicion();

    fireEvent.change(obtenerCampoNombre(), {
      target: { value: "Frutas modificadas" },
    });

    enviarFormulario();

    const dialogo = screen.getByRole("dialog");

    expect(
      await within(dialogo).findByRole("alert")
    ).toBeTruthy();
  });
});

// ==================================================
// ELIMINAR CATEGORÍA
// ==================================================

describe("CategoriesPage - Eliminar categoría", () => {
  it("debe eliminar una categoría cuando el usuario confirma", async () => {
    renderPagina();

    await esperarCarga();

    const fila = obtenerFila("Frutas");

    fireEvent.click(
      within(fila).getByRole("button", {
        name: /Eliminar/i,
      })
    );

    await waitFor(() => {
      expect(confirmarMock).toHaveBeenCalled();

      expect(api.eliminarCategoriaApi).toHaveBeenCalledWith(
        "Frutas"
      );
    });
  });

  it("no debe eliminar una categoría cuando el usuario cancela", async () => {
    confirmarMock.mockResolvedValue(false);

    renderPagina();

    await esperarCarga();

    const fila = obtenerFila("Frutas");

    fireEvent.click(
      within(fila).getByRole("button", {
        name: /Eliminar/i,
      })
    );

    await waitFor(() => {
      expect(confirmarMock).toHaveBeenCalled();
    });

    expect(
      api.eliminarCategoriaApi
    ).not.toHaveBeenCalled();
  });

  it("debe mostrar una alerta cuando falla la eliminación", async () => {
    vi.mocked(api.eliminarCategoriaApi).mockRejectedValue(
      new Error("No fue posible eliminar")
    );

    renderPagina();

    await esperarCarga();

    const fila = obtenerFila("Frutas");

    fireEvent.click(
      within(fila).getByRole("button", {
        name: /Eliminar/i,
      })
    );

    expect(
      await screen.findByRole("alert")
    ).toBeTruthy();
  });
});

// ==================================================
// ACTUALIZAR LISTADO
// ==================================================

describe("CategoriesPage - Actualizar listado", () => {
  it("debe volver a cargar las categorías al pulsar actualizar", async () => {
    renderPagina();

    await esperarCarga();

    const llamadasIniciales =
      vi.mocked(api.obtenerCategorias).mock.calls.length;

    const botonActualizar = screen.getByRole("button", {
      name: /Actualizar/i,
    });

    fireEvent.click(botonActualizar);

    await waitFor(() => {
      expect(api.obtenerCategorias).toHaveBeenCalledTimes(
        llamadasIniciales + 1
      );
    });
  });

  it("debe cerrar una alerta global al pulsar cerrar", async () => {
    vi.mocked(api.obtenerCategorias).mockRejectedValue(
      new Error("Error de conexión")
    );

    renderPagina();

    const alerta = await screen.findByRole("alert");

    expect(alerta).toBeTruthy();

    fireEvent.click(
      within(alerta).getByRole("button", {
        name: /Cerrar alerta/i,
      })
    );

    expect(screen.queryByRole("alert")).toBeNull();
  });
});