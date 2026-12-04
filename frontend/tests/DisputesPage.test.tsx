
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  obtenerDisputas: vi.fn(),
  actualizarDisputa: vi.fn(),
  user: { id: 1, rol: "Administrador" } as {
    id: number;
    rol: string;
  } | null,
}));

vi.mock("../src/context/authContexto", () => ({
  useAuth: () => ({ user: mocks.user }),
}));

vi.mock("../src/services/api", () => ({
  obtenerDisputas: mocks.obtenerDisputas,
  actualizarDisputa: mocks.actualizarDisputa,
}));

vi.mock("../src/components/common/Modal", () => ({
  default: ({
    isOpen,
    onClose,
    title,
    children,
  }: {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
  }) =>
    isOpen ? (
      <div data-testid="modal">
        <h2>{title}</h2>
        <button type="button" onClick={onClose}>
          Cerrar modal
        </button>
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
    message?: string;
    onClose: () => void;
  }) =>
    message ? (
      <div data-testid="alerta" data-type={type}>
        <span>{message}</span>
        <button type="button" onClick={onClose}>
          Cerrar alerta
        </button>
      </div>
    ) : null,
}));

import DisputesPage from "../src/pages/shared/DisputesPage";

const disputasMock = [
  {
    id: 1,
    reserva_id: 101,
    fecha_apertura: "2026-11-20",
    descripcion: "El producto recibido no corresponde con lo reservado.",
    estado: "Abierta",
    resolucion: "",
  },
  {
    id: 2,
    reserva_id: 102,
    fecha_apertura: "2026-11-21",
    descripcion: "El pedido llegó incompleto.",
    estado: "En revisión",
    resolucion: "Estamos revisando el caso.",
  },
  {
    id: 3,
    reserva_id: 103,
    fecha_apertura: "2026-11-22",
    descripcion: "El comprador recibió correctamente el pedido.",
    estado: "Resuelta",
    resolucion: "Se verificó la entrega.",
  },
  {
    id: 4,
    reserva_id: 104,
    fecha_apertura: "",
    descripcion: "Reclamo cerrado.",
    estado: "Cerrada",
    resolucion: "Caso cerrado.",
  },
];

function renderizar() {
  return render(<DisputesPage />);
}

function obtenerFilas() {
  return Array.from(
    document.querySelectorAll(".tabla-datos tbody tr"),
  );
}

function obtenerEstadisticas() {
  return Array.from(
    document.querySelectorAll(".stat-numero"),
  ).map((elemento) => elemento.textContent);
}

function abrirPrimeraDisputa() {
  fireEvent.click(
    screen.getAllByRole("button", { name: "Gestionar" })[0],
  );
}

beforeEach(() => {
  vi.clearAllMocks();

  mocks.user = { id: 1, rol: "Administrador" };

  mocks.obtenerDisputas.mockResolvedValue(disputasMock);
  mocks.actualizarDisputa.mockResolvedValue({
    mensaje: "Disputa actualizada",
  });
});

afterEach(() => {
  cleanup();
});

// ============================================================
// RENDERIZADO Y CARGA
// ============================================================

describe("DisputesPage - Renderizado y carga", () => {
  it("muestra el encabezado y la descripción de la página", async () => {
    renderizar();

    expect(screen.getByText(/Gestión de Disputas/i)).not.toBeNull();
    expect(
      screen.getByText(/Disputas abiertas por compradores/i),
    ).not.toBeNull();

    await screen.findByText("El pedido llegó incompleto.");
  });

  it("consulta las disputas al cargar la página", async () => {
    renderizar();

    await waitFor(() => {
      expect(mocks.obtenerDisputas).toHaveBeenCalledTimes(1);
    });

    expect(
      await screen.findByText(
        "El producto recibido no corresponde con lo reservado.",
      ),
    ).not.toBeNull();
  });

  it("muestra el indicador de carga mientras espera la API", async () => {
    let resolver!: (valor: typeof disputasMock) => void;

    mocks.obtenerDisputas.mockReturnValue(
      new Promise((resolve) => {
        resolver = resolve;
      }),
    );

    renderizar();

    expect(screen.getByText("Cargando...")).not.toBeNull();
    expect(obtenerEstadisticas()).toEqual(["...", "...", "...", "..."]);

    resolver(disputasMock);

    await screen.findByText("El pedido llegó incompleto.");
  });

  it("muestra un estado vacío cuando no existen disputas", async () => {
    mocks.obtenerDisputas.mockResolvedValue([]);

    renderizar();

    expect(
      await screen.findByText("No hay disputas registradas"),
    ).not.toBeNull();

    expect(obtenerEstadisticas()).toEqual(["0", "0", "0", "0"]);
  });

  it("utiliza una lista vacía cuando la API no devuelve un arreglo", async () => {
    mocks.obtenerDisputas.mockResolvedValue({
      mensaje: "Respuesta inesperada",
    });

    renderizar();

    expect(
      await screen.findByText("No hay disputas registradas"),
    ).not.toBeNull();

    expect(obtenerEstadisticas()).toEqual(["0", "0", "0", "0"]);
  });

  it("muestra una alerta cuando falla la carga de disputas", async () => {
    mocks.obtenerDisputas.mockRejectedValue(
      new Error("Error de conexión"),
    );

    renderizar();

    expect(await screen.findByTestId("alerta")).not.toBeNull();
    expect(screen.getByText("Error de conexión")).not.toBeNull();
    expect(screen.getByText("No hay disputas registradas")).not.toBeNull();
  });

  it("muestra las estadísticas de las disputas", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    expect(obtenerEstadisticas()).toEqual(["4", "1", "1", "2"]);
  });

  it("muestra Reciente cuando una disputa no tiene fecha de apertura", async () => {
    renderizar();

    await screen.findByText("Reclamo cerrado.");

    expect(screen.getByText("Reciente")).not.toBeNull();
  });

  it("recorta las descripciones que superan los 60 caracteres", async () => {
    const descripcionLarga = "A".repeat(80);

    mocks.obtenerDisputas.mockResolvedValue([
      {
        ...disputasMock[0],
        descripcion: descripcionLarga,
      },
    ]);

    renderizar();

    await screen.findByText("A".repeat(60) + "…");

    expect(screen.queryByText(descripcionLarga)).toBeNull();
  });

  it("muestra la descripción completa cuando tiene 60 caracteres o menos", async () => {
    const descripcion = "Descripción breve del reclamo.";

    mocks.obtenerDisputas.mockResolvedValue([
      {
        ...disputasMock[0],
        descripcion,
      },
    ]);

    renderizar();

    expect(await screen.findByText(descripcion)).not.toBeNull();
  });

  it("muestra una descripción vacía cuando el campo no está definido", async () => {
    mocks.obtenerDisputas.mockResolvedValue([
      {
        ...disputasMock[0],
        descripcion: undefined,
      },
    ]);

    renderizar();

    await screen.findByRole("button", { name: "Gestionar" });

    const fila = obtenerFilas()[0];
    const celdas = fila.querySelectorAll("td");

    expect(obtenerFilas()).toHaveLength(1);
    expect(celdas[3].textContent).toBe("");
  });
});

// ============================================================
// FILTROS
// ============================================================

describe("DisputesPage - Filtros", () => {
  it("muestra todas las disputas inicialmente", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    expect(obtenerFilas()).toHaveLength(4);
  });

  it("filtra las disputas por estado Abierta", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "Abierta" },
    });

    expect(obtenerFilas()).toHaveLength(1);
    expect(
      screen.getByText(
        "El producto recibido no corresponde con lo reservado.",
      ),
    ).not.toBeNull();
  });

  it("filtra las disputas por estado En revisión", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "En revisión" },
    });

    expect(obtenerFilas()).toHaveLength(1);
    expect(screen.getByText("El pedido llegó incompleto.")).not.toBeNull();
  });

  it("filtra las disputas por estado Resuelta", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "Resuelta" },
    });

    expect(obtenerFilas()).toHaveLength(1);
    expect(
      screen.getByText("El comprador recibió correctamente el pedido."),
    ).not.toBeNull();
  });

  it("filtra las disputas por estado Cerrada", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "Cerrada" },
    });

    expect(obtenerFilas()).toHaveLength(1);
    expect(screen.getByText("Reclamo cerrado.")).not.toBeNull();
  });

  it("muestra el mensaje vacío cuando el filtro no encuentra resultados", async () => {
    mocks.obtenerDisputas.mockResolvedValue([
      disputasMock[0],
    ]);

    renderizar();

    await screen.findByText(
      "El producto recibido no corresponde con lo reservado.",
    );

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "Resuelta" },
    });

    const mensaje = screen.getByText("No hay disputas registradas");

    expect(mensaje).not.toBeNull();

    // La tabla conserva una fila para mostrar el mensaje vacío.
    const filas = obtenerFilas();

    expect(filas).toHaveLength(1);
    expect(filas[0].textContent).toContain(
      "No hay disputas registradas",
    );

    // No debe aparecer ninguna acción de gestión.
    expect(
      screen.queryByRole("button", { name: "Gestionar" }),
    ).toBeNull();
  });

  it("vuelve a mostrar todas las disputas al seleccionar Todos los estados", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    const filtro = screen.getByRole("combobox");

    fireEvent.change(filtro, {
      target: { value: "Abierta" },
    });

    expect(obtenerFilas()).toHaveLength(1);

    fireEvent.change(filtro, {
      target: { value: "" },
    });

    expect(obtenerFilas()).toHaveLength(4);
  });
});

// ============================================================
// PERMISOS Y PRESENTACIÓN
// ============================================================

describe("DisputesPage - Permisos y presentación", () => {
  it("permite gestionar disputas al administrador", async () => {
    mocks.user = { id: 1, rol: "Administrador" };

    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    expect(
      screen.getAllByRole("button", { name: "Gestionar" }),
    ).toHaveLength(4);
  });

  it("no muestra botones de gestión a un comprador", async () => {
    mocks.user = { id: 2, rol: "Comprador" };

    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    expect(
      screen.queryByRole("button", { name: "Gestionar" }),
    ).toBeNull();

    expect(screen.getByText("En mediación")).not.toBeNull();
  });

  it("muestra la resolución al usuario que no es administrador", async () => {
    mocks.user = { id: 2, rol: "Comprador" };

    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    expect(screen.getByText("Estamos revisando el caso.")).not.toBeNull();
    expect(screen.getByText("Se verificó la entrega.")).not.toBeNull();
    expect(screen.getByText("Caso cerrado.")).not.toBeNull();
  });

  it("muestra En mediación cuando la disputa no tiene resolución", async () => {
    mocks.user = { id: 2, rol: "Comprador" };

    mocks.obtenerDisputas.mockResolvedValue([
      {
        ...disputasMock[0],
        resolucion: "",
      },
    ]);

    renderizar();

    expect(await screen.findByText("En mediación")).not.toBeNull();
  });

  it("muestra el estado de carga si todavía no se han obtenido las disputas", () => {
    mocks.obtenerDisputas.mockReturnValue(new Promise(() => {}));

    renderizar();

    expect(screen.getByText("Cargando...")).not.toBeNull();
  });
});

// ============================================================
// MODAL DE RESOLUCIÓN
// ============================================================

describe("DisputesPage - Modal de resolución", () => {
  it("abre el modal al pulsar Gestionar", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    expect(screen.getByTestId("modal")).not.toBeNull();
    expect(screen.getByText("Resolver Disputa #1")).not.toBeNull();
  });

  it("muestra la información de la reserva y del reclamo", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    const modal = screen.getByTestId("modal");

    expect(screen.getByText("Reserva:")).not.toBeNull();
    expect(modal.textContent).toContain("#101");
    expect(screen.getByText("Reclamo del comprador:")).not.toBeNull();

    const parrafos = Array.from(modal.querySelectorAll("p"));

    expect(
      parrafos.some(
        (parrafo) =>
          parrafo.textContent ===
          "El producto recibido no corresponde con lo reservado.",
      ),
    ).toBe(true);
  });

  it("establece En revisión como estado inicial de una disputa abierta", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    const selects = screen.getAllByRole("combobox");

    expect((selects[1] as HTMLSelectElement).value).toBe("En revisión");
  });

  it("conserva el estado inicial cuando la disputa no está abierta", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    fireEvent.click(
      screen.getAllByRole("button", { name: "Gestionar" })[1],
    );

    const selects = screen.getAllByRole("combobox");

    expect((selects[1] as HTMLSelectElement).value).toBe("En revisión");
    expect(screen.getByText("Resolver Disputa #2")).not.toBeNull();
  });

  it("carga la resolución anterior de una disputa", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    fireEvent.click(
      screen.getAllByRole("button", { name: "Gestionar" })[1],
    );

    expect(
      (
        screen.getByPlaceholderText(
          "Explica qué se decidió y por qué...",
        ) as HTMLTextAreaElement
      ).value,
    ).toBe("Estamos revisando el caso.");
  });

  it("permite cambiar el estado de la disputa", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    const selects = screen.getAllByRole("combobox");

    fireEvent.change(selects[1], {
      target: { value: "Resuelta" },
    });

    expect((selects[1] as HTMLSelectElement).value).toBe("Resuelta");
  });

  it("permite escribir una resolución", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    const textarea = screen.getByPlaceholderText(
      "Explica qué se decidió y por qué...",
    );

    fireEvent.change(textarea, {
      target: { value: "Se aprueba el reclamo." },
    });

    expect((textarea as HTMLTextAreaElement).value).toBe(
      "Se aprueba el reclamo.",
    );
  });

  it("permite activar y desactivar el reembolso", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    const checkbox = screen.getByRole("checkbox");

    expect((checkbox as HTMLInputElement).checked).toBe(false);

    fireEvent.click(checkbox);

    expect((checkbox as HTMLInputElement).checked).toBe(true);

    fireEvent.click(checkbox);

    expect((checkbox as HTMLInputElement).checked).toBe(false);
  });

  it("cierra el modal al pulsar Cancelar", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByTestId("modal")).toBeNull();
  });

  it("cierra el modal cuando se ejecuta onClose", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    fireEvent.click(screen.getByRole("button", { name: "Cerrar modal" }));

    expect(screen.queryByTestId("modal")).toBeNull();
  });
});

// ============================================================
// GUARDAR RESOLUCIÓN
// ============================================================

describe("DisputesPage - Guardar resolución", () => {
  it("actualiza una disputa correctamente", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    fireEvent.change(
      screen.getByPlaceholderText("Explica qué se decidió y por qué..."),
      {
        target: { value: "Se aprueba el reclamo." },
      },
    );

    const selects = screen.getAllByRole("combobox");

    fireEvent.change(selects[1], {
      target: { value: "Resuelta" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(mocks.actualizarDisputa).toHaveBeenCalledWith(1, {
        estado: "Resuelta",
        resolucion: "Se aprueba el reclamo.",
        reembolsar: false,
      });
    });

    expect(
      await screen.findByText(
        "Disputa actualizada y resolución procesada.",
      ),
    ).not.toBeNull();

    await waitFor(() => {
      expect(screen.queryByTestId("modal")).toBeNull();
    });

    await waitFor(() => {
      expect(mocks.obtenerDisputas.mock.calls.length).toBeGreaterThan(1);
    });
  });

  it("envía null cuando la resolución está vacía", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    fireEvent.change(
      screen.getByPlaceholderText("Explica qué se decidió y por qué..."),
      {
        target: { value: "   " },
      },
    );

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(mocks.actualizarDisputa).toHaveBeenCalledWith(1, {
        estado: "En revisión",
        resolucion: null,
        reembolsar: false,
      });
    });
  });

  it("elimina los espacios al inicio y al final de la resolución", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    fireEvent.change(
      screen.getByPlaceholderText("Explica qué se decidió y por qué..."),
      {
        target: { value: "   Reclamo aceptado   " },
      },
    );

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(mocks.actualizarDisputa).toHaveBeenCalledWith(1, {
        estado: "En revisión",
        resolucion: "Reclamo aceptado",
        reembolsar: false,
      });
    });
  });

  it("envía reembolsar en true cuando se marca la casilla", async () => {
    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    fireEvent.click(screen.getByRole("checkbox"));

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(mocks.actualizarDisputa).toHaveBeenCalledWith(1, {
        estado: "En revisión",
        resolucion: null,
        reembolsar: true,
      });
    });
  });

  it("muestra una alerta cuando falla la actualización", async () => {
    mocks.actualizarDisputa.mockRejectedValue(
      new Error("No se pudo procesar la resolución"),
    );

    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(
      await screen.findByText("No se pudo procesar la resolución"),
    ).not.toBeNull();

    expect(screen.getByTestId("modal")).not.toBeNull();
  });

  it("permite cerrar la alerta de error", async () => {
    mocks.obtenerDisputas.mockRejectedValue(
      new Error("Error de conexión"),
    );

    renderizar();

    expect(await screen.findByTestId("alerta")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Cerrar alerta" }));

    expect(screen.queryByTestId("alerta")).toBeNull();
  });

  it("deshabilita el botón Guardar mientras se procesa la actualización", async () => {
    let resolver!: () => void;

    mocks.actualizarDisputa.mockReturnValue(
      new Promise<void>((resolve) => {
        resolver = resolve;
      }),
    );

    renderizar();

    await screen.findByText("El pedido llegó incompleto.");

    abrirPrimeraDisputa();

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      const boton = screen.getByRole("button", {
        name: "Guardar",
      }) as HTMLButtonElement;

      expect(boton.disabled).toBe(true);
    });

    resolver();

    await waitFor(() => {
      expect(screen.queryByTestId("modal")).toBeNull();
    });

    expect(
      await screen.findByText(
        "Disputa actualizada y resolución procesada.",
      ),
    ).not.toBeNull();
  });
});
