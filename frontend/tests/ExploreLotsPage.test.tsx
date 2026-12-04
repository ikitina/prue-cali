
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import ExploreLotsPage from "../src/pages/buyer/ExploreLotsPage";

// ============================================================
// MOCKS
// ============================================================

const mocks = vi.hoisted(() => ({
  obtenerLotes: vi.fn(),
  obtenerCategorias: vi.fn(),
  crearReserva: vi.fn(),
  useAuth: vi.fn(),
}));

vi.mock("../src/services/api", () => ({
  obtenerLotes: mocks.obtenerLotes,
  obtenerCategorias: mocks.obtenerCategorias,
  crearReserva: mocks.crearReserva,
}));

vi.mock("../src/context/authContexto", () => ({
  useAuth: mocks.useAuth,
}));

vi.mock("../src/components/common/Modal", () => ({
  default: ({
    isOpen,
    title,
    onClose,
    children,
  }: {
    isOpen: boolean;
    title: string;
    onClose: () => void;
    children: React.ReactNode;
  }) =>
    isOpen ? (
      <div data-testid="modal">
        <h2>{title}</h2>
        {children}
        <button type="button" onClick={onClose}>
          Cerrar modal
        </button>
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
      <div role="alert" data-type={type}>
        <span>{message}</span>
        <button type="button" onClick={onClose}>
          Cerrar alerta
        </button>
      </div>
    ) : null,
}));

// ============================================================
// DATOS DE PRUEBA
// ============================================================

const lotesMock = [
  {
    id: 1,
    producto: "Tomate",
    productor: "Carlos Pérez",
    cantidad: 100,
    kg_reservados: 20,
    categoria: "Hortalizas",
    precio_kg: 3000,
    fecha_cosecha: "2026-12-20",
    estado: "Activo",
    imagen_url: "https://ejemplo.com/tomate.jpg",
  },
  {
    id: 2,
    producto: "Papa",
    productor: "María López",
    cantidad: 200,
    kg_reservados: 50,
    categoria: "Tubérculos",
    precio_kg: 2000,
    fecha_cosecha: "2026-12-25",
    estado: "Activo",
  },
  {
    id: 3,
    producto: "Zanahoria",
    productor: "Pedro Gómez",
    cantidad: 80,
    kg_reservados: 0,
    categoria: "Hortalizas",
    precio_kg: 4000,
    fecha_cosecha: "",
    estado: "",
  },
];

const categoriasMock = [
  { nombre: "Hortalizas" },
  { nombre: "Tubérculos" },
];

const renderizar = async () => {
  render(<ExploreLotsPage />);

  await waitFor(() => {
    expect(mocks.obtenerLotes).toHaveBeenCalledWith({
      estado: "Activo",
    });
  });
};

// ============================================================
// CONFIGURACIÓN
// ============================================================

beforeEach(() => {
  vi.clearAllMocks();

  mocks.useAuth.mockReturnValue({
    user: {
      id: 10,
      nombre: "Comprador de prueba",
      rol: "Comprador",
    },
  });

  mocks.obtenerLotes.mockResolvedValue(lotesMock);
  mocks.obtenerCategorias.mockResolvedValue(categoriasMock);
  mocks.crearReserva.mockResolvedValue({ id: 100 });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// ============================================================
// CARGA INICIAL
// ============================================================

describe("ExploreLotsPage - carga inicial", () => {
  it("solicita los lotes y las categorías al iniciar", async () => {
    await renderizar();

    await waitFor(() => {
      expect(mocks.obtenerLotes).toHaveBeenCalledTimes(1);
      expect(mocks.obtenerCategorias).toHaveBeenCalledTimes(1);
    });

    expect(mocks.obtenerLotes).toHaveBeenCalledWith({
      estado: "Activo",
    });
  });

  it("muestra los lotes recibidos del servicio", async () => {
    await renderizar();

    expect(await screen.findByText("Tomate")).not.toBeNull();
    expect(screen.getByText("Papa")).not.toBeNull();
    expect(screen.getByText("Zanahoria")).not.toBeNull();
  });

  it("muestra las categorías recibidas", async () => {
    await renderizar();

    await screen.findByText("Tomate");

    const selector = screen.getByDisplayValue(
      "Todas las categorias",
    ) as HTMLSelectElement;

    expect(
      selector.querySelector('option[value="Hortalizas"]'),
    ).not.toBeNull();

    expect(
      selector.querySelector('option[value="Tubérculos"]'),
    ).not.toBeNull();
  });

  it("muestra el mensaje de carga mientras se resuelven las peticiones", async () => {
    let resolverLotes!: (value: typeof lotesMock) => void;
    let resolverCategorias!: (value: typeof categoriasMock) => void;

    mocks.obtenerLotes.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolverLotes = resolve;
        }),
    );

    mocks.obtenerCategorias.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolverCategorias = resolve;
        }),
    );

    render(<ExploreLotsPage />);

    expect(screen.getByText("Cargando...")).not.toBeNull();

    await act(async () => {
      resolverLotes(lotesMock);
      resolverCategorias(categoriasMock);
    });

    expect(await screen.findByText("Tomate")).not.toBeNull();
    expect(screen.queryByText("Cargando...")).toBeNull();
  });

  it("muestra el estado vacío cuando no hay lotes", async () => {
    mocks.obtenerLotes.mockResolvedValue([]);

    render(<ExploreLotsPage />);

    expect(
      await screen.findByText("Sin lotes disponibles"),
    ).not.toBeNull();
  });

  it("mantiene los lotes si falla la carga de categorías", async () => {
    mocks.obtenerCategorias.mockRejectedValue(
      new Error("Error al cargar categorías"),
    );

    render(<ExploreLotsPage />);

    expect(await screen.findByText("Tomate")).not.toBeNull();
    expect(screen.getByText("Papa")).not.toBeNull();
  });

  it("muestra el estado vacío si falla la carga de lotes", async () => {
    mocks.obtenerLotes.mockRejectedValue(
      new Error("Error al cargar lotes"),
    );

    render(<ExploreLotsPage />);

    expect(
      await screen.findByText("Sin lotes disponibles"),
    ).not.toBeNull();
  });

  it("permite que ambas peticiones fallen sin dejar la pantalla cargando", async () => {
    mocks.obtenerLotes.mockRejectedValue(new Error("Error lotes"));
    mocks.obtenerCategorias.mockRejectedValue(
      new Error("Error categorías"),
    );

    render(<ExploreLotsPage />);

    expect(
      await screen.findByText("Sin lotes disponibles"),
    ).not.toBeNull();

    expect(screen.queryByText("Cargando...")).toBeNull();
  });
});

// ============================================================
// FILTROS
// ============================================================

describe("ExploreLotsPage - filtros", () => {
  it("filtra por nombre del producto", async () => {
    await renderizar();

    fireEvent.change(
      screen.getByPlaceholderText("Buscar producto..."),
      { target: { value: "tomate" } },
    );

    expect(screen.getByText("Tomate")).not.toBeNull();
    expect(screen.queryByText("Papa")).toBeNull();
    expect(screen.queryByText("Zanahoria")).toBeNull();
  });

  it("filtra por nombre del productor", async () => {
    await renderizar();

    fireEvent.change(
      screen.getByPlaceholderText("Buscar producto..."),
      { target: { value: "maría" } },
    );

    expect(screen.getByText("Papa")).not.toBeNull();
    expect(screen.queryByText("Tomate")).toBeNull();
  });

  it("realiza la búsqueda sin distinguir mayúsculas y minúsculas", async () => {
    await renderizar();

    fireEvent.change(
      screen.getByPlaceholderText("Buscar producto..."),
      { target: { value: "TOMATE" } },
    );

    expect(screen.getByText("Tomate")).not.toBeNull();
    expect(screen.queryByText("Papa")).toBeNull();
  });

  it("permite filtrar por categoría", async () => {
    await renderizar();

    fireEvent.change(
      screen.getByDisplayValue("Todas las categorias"),
      { target: { value: "Tubérculos" } },
    );

    expect(screen.getByText("Papa")).not.toBeNull();
    expect(screen.queryByText("Tomate")).toBeNull();
    expect(screen.queryByText("Zanahoria")).toBeNull();
  });

  it("filtra por precio mínimo", async () => {
    await renderizar();

    fireEvent.change(
      screen.getByPlaceholderText("Precio mín $/kg"),
      { target: { value: "3000" } },
    );

    expect(screen.getByText("Tomate")).not.toBeNull();
    expect(screen.getByText("Zanahoria")).not.toBeNull();
    expect(screen.queryByText("Papa")).toBeNull();
  });

  it("filtra por precio máximo", async () => {
    await renderizar();

    fireEvent.change(
      screen.getByPlaceholderText("Precio máx $/kg"),
      { target: { value: "3000" } },
    );

    expect(screen.getByText("Tomate")).not.toBeNull();
    expect(screen.getByText("Papa")).not.toBeNull();
    expect(screen.queryByText("Zanahoria")).toBeNull();
  });

  it("combina los filtros de precio mínimo y máximo", async () => {
    await renderizar();

    fireEvent.change(
      screen.getByPlaceholderText("Precio mín $/kg"),
      { target: { value: "2500" } },
    );

    fireEvent.change(
      screen.getByPlaceholderText("Precio máx $/kg"),
      { target: { value: "3500" } },
    );

    expect(screen.getByText("Tomate")).not.toBeNull();
    expect(screen.queryByText("Papa")).toBeNull();
    expect(screen.queryByText("Zanahoria")).toBeNull();
  });

  it("filtra por fecha de cosecha desde", async () => {
    await renderizar();

    fireEvent.change(screen.getByTitle("Cosecha desde"), {
      target: { value: "2026-12-22" },
    });

    expect(screen.getByText("Papa")).not.toBeNull();
    expect(screen.queryByText("Tomate")).toBeNull();
    expect(screen.queryByText("Zanahoria")).toBeNull();
  });

  it("filtra por fecha de cosecha hasta", async () => {
    await renderizar();

    fireEvent.change(screen.getByTitle("Cosecha hasta"), {
      target: { value: "2026-12-22" },
    });

    expect(screen.getByText("Tomate")).not.toBeNull();
    expect(screen.queryByText("Papa")).toBeNull();
    expect(screen.queryByText("Zanahoria")).toBeNull();
  });

  it("combina búsqueda, categoría y precio", async () => {
    await renderizar();

    fireEvent.change(
      screen.getByPlaceholderText("Buscar producto..."),
      { target: { value: "tomate" } },
    );

    fireEvent.change(
      screen.getByDisplayValue("Todas las categorias"),
      { target: { value: "Hortalizas" } },
    );

    fireEvent.change(
      screen.getByPlaceholderText("Precio mín $/kg"),
      { target: { value: "2500" } },
    );

    expect(screen.getByText("Tomate")).not.toBeNull();
    expect(screen.queryByText("Papa")).toBeNull();
    expect(screen.queryByText("Zanahoria")).toBeNull();
  });

  it("muestra el mensaje vacío cuando ningún lote coincide con los filtros", async () => {
    await renderizar();

    fireEvent.change(
      screen.getByPlaceholderText("Buscar producto..."),
      { target: { value: "producto inexistente" } },
    );

    expect(
      screen.getByText("Sin lotes disponibles"),
    ).not.toBeNull();
  });

  it("permite limpiar la búsqueda y recuperar todos los lotes", async () => {
    await renderizar();

    const busqueda = screen.getByPlaceholderText(
      "Buscar producto...",
    );

    fireEvent.change(busqueda, {
      target: { value: "tomate" },
    });

    expect(screen.queryByText("Papa")).toBeNull();

    fireEvent.change(busqueda, {
      target: { value: "" },
    });

    expect(screen.getByText("Tomate")).not.toBeNull();
    expect(screen.getByText("Papa")).not.toBeNull();
    expect(screen.getByText("Zanahoria")).not.toBeNull();
  });

  it("permite seleccionar una distancia", async () => {
    await renderizar();

    fireEvent.change(screen.getByTitle("Distancia"), {
      target: { value: "20" },
    });

    expect(
      (screen.getByTitle("Distancia") as HTMLSelectElement).value,
    ).toBe("20");
  });
});

// ============================================================
// INFORMACIÓN DE LOS LOTES
// ============================================================

describe("ExploreLotsPage - información de lotes", () => {
  it("calcula los kilogramos disponibles restando los reservados", async () => {
    await renderizar();

    const filas = screen.getAllByRole("row");

    expect(filas[1].textContent).toContain("80 kg");
    expect(filas[2].textContent).toContain("150 kg");
    expect(filas[3].textContent).toContain("80 kg");
  });

  it("muestra un guion cuando el productor no está definido", async () => {
    mocks.obtenerLotes.mockResolvedValue([
      {
        ...lotesMock[0],
        productor: "",
      },
    ]);

    render(<ExploreLotsPage />);

    await screen.findByText("Tomate");

    const fila = screen.getByText("Tomate").closest("tr");
    expect(fila?.textContent).toContain("—");
  });

  it("muestra el estado Activo cuando el lote no tiene estado", async () => {
    await renderizar();

    const fila = screen.getByText("Zanahoria").closest("tr");

    expect(fila?.textContent).toContain("Activo");
  });

  it("muestra la fecha de cosecha cuando está disponible", async () => {
    await renderizar();

    expect(screen.getByText("2026-12-20")).not.toBeNull();
  });
});

// ============================================================
// MODAL DE RESERVA
// ============================================================

describe("ExploreLotsPage - modal de reserva", () => {
  it("abre el modal al seleccionar Reservar", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    expect(screen.getByTestId("modal")).not.toBeNull();
    expect(screen.getByText("Crear Reserva")).not.toBeNull();
  });

  it("muestra los datos del lote seleccionado", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    expect(
      (screen.getByDisplayValue("Tomate") as HTMLInputElement).value,
    ).toBe("Tomate");

    expect(
      (screen.getByDisplayValue("Carlos Pérez") as HTMLInputElement).value,
    ).toBe("Carlos Pérez");
  });

  it("muestra la imagen del producto cuando existe", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    const imagen = screen.getByAltText("Producto") as HTMLImageElement;

    expect(imagen.src).toBe("https://ejemplo.com/tomate.jpg");
  });

  it("no muestra imagen cuando el lote no tiene imagen", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[1],
    );

    expect(screen.queryByAltText("Producto")).toBeNull();
  });

  it("establece la fecha de cosecha como fecha inicial de entrega", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    expect(
      (screen.getByDisplayValue("2026-12-20") as HTMLInputElement).value,
    ).toBe("2026-12-20");
  });

  it("cierra el modal con el botón Cancelar", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByTestId("modal")).toBeNull();
  });

  it("cierra el modal con el botón de cierre", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Cerrar modal" }),
    );

    expect(screen.queryByTestId("modal")).toBeNull();
  });
});

// ============================================================
// VALIDACIONES DE RESERVA
// ============================================================

describe("ExploreLotsPage - validación de reserva", () => {
  it("rechaza una cantidad igual a cero", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    fireEvent.change(screen.getByPlaceholderText("Ej: 50"), {
      target: { value: "0" },
    });

    fireEvent.submit(screen.getByTestId("modal").querySelector("form")!);

    expect(await screen.findByRole("alert")).not.toBeNull();
    expect(screen.getByText(/Ingrese una cantidad valida/)).not.toBeNull();
    expect(mocks.crearReserva).not.toHaveBeenCalled();
  });

  it("rechaza cantidades negativas", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    fireEvent.change(screen.getByPlaceholderText("Ej: 50"), {
      target: { value: "-5" },
    });

    fireEvent.submit(screen.getByTestId("modal").querySelector("form")!);

    expect(
      await screen.findByText(/Ingrese una cantidad valida/),
    ).not.toBeNull();

    expect(mocks.crearReserva).not.toHaveBeenCalled();
  });

  it("rechaza una cantidad superior a los kilogramos disponibles", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    fireEvent.change(screen.getByPlaceholderText("Ej: 50"), {
      target: { value: "81" },
    });

    fireEvent.submit(screen.getByTestId("modal").querySelector("form")!);

    expect(
      await screen.findByText(/Maximo disponible: 80 kg/),
    ).not.toBeNull();

    expect(mocks.crearReserva).not.toHaveBeenCalled();
  });

  it("acepta una cantidad igual al máximo disponible", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    fireEvent.change(screen.getByPlaceholderText("Ej: 50"), {
      target: { value: "80" },
    });

    mocks.crearReserva.mockResolvedValue({ id: 200 });

    fireEvent.submit(screen.getByTestId("modal").querySelector("form")!);

    await waitFor(() => {
      expect(mocks.crearReserva).toHaveBeenCalledWith({
        lote_id: 1,
        comprador_id: 10,
        cantidad: 80,
      });
    });
  });

  it("no crea la reserva si no hay usuario autenticado", async () => {
    mocks.useAuth.mockReturnValue({ user: null });

    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    fireEvent.change(screen.getByPlaceholderText("Ej: 50"), {
      target: { value: "20" },
    });

    fireEvent.submit(screen.getByTestId("modal").querySelector("form")!);

    expect(mocks.crearReserva).not.toHaveBeenCalled();
  });
});

// ============================================================
// CREACIÓN DE RESERVAS
// ============================================================

describe("ExploreLotsPage - creación de reserva", () => {
  it("crea una reserva con los datos correctos", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    fireEvent.change(screen.getByPlaceholderText("Ej: 50"), {
      target: { value: "30" },
    });

    fireEvent.submit(screen.getByTestId("modal").querySelector("form")!);

    await waitFor(() => {
      expect(mocks.crearReserva).toHaveBeenCalledWith({
        lote_id: 1,
        comprador_id: 10,
        cantidad: 30,
      });
    });
  });

  it("muestra el mensaje cuando la reserva se crea correctamente", async () => {
    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    fireEvent.change(screen.getByPlaceholderText("Ej: 50"), {
      target: { value: "30" },
    });

    fireEvent.submit(screen.getByTestId("modal").querySelector("form")!);

    expect(
      await screen.findByText("¡Reserva creada con exito!"),
    ).not.toBeNull();
  });

  it("muestra un mensaje cuando falla la creación de la reserva", async () => {
    mocks.crearReserva.mockRejectedValue(
      new Error("No se pudo crear la reserva"),
    );

    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    fireEvent.change(screen.getByPlaceholderText("Ej: 50"), {
      target: { value: "30" },
    });

    fireEvent.submit(screen.getByTestId("modal").querySelector("form")!);

    expect(
      await screen.findByText("No se pudo crear la reserva"),
    ).not.toBeNull();
  });

  it("muestra el mensaje alternativo para errores desconocidos", async () => {
    mocks.crearReserva.mockRejectedValue("error desconocido");

    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    fireEvent.change(screen.getByPlaceholderText("Ej: 50"), {
      target: { value: "30" },
    });

    fireEvent.submit(screen.getByTestId("modal").querySelector("form")!);

    expect(
      await screen.findByRole("alert"),
    ).not.toBeNull();
  });

  it("deshabilita el botón de confirmación mientras se procesa la reserva", async () => {
    let resolverReserva!: (value: { id: number }) => void;

    mocks.crearReserva.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolverReserva = resolve;
        }),
    );

    await renderizar();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Reservar" })[0],
    );

    fireEvent.change(screen.getByPlaceholderText("Ej: 50"), {
      target: { value: "30" },
    });

    fireEvent.submit(screen.getByTestId("modal").querySelector("form")!);

    await waitFor(() => {
      expect(
        (screen.getByRole("button", {
          name: "Confirmar Reserva",
        }) as HTMLButtonElement).disabled,
      ).toBe(true);
    });

    await act(async () => {
      resolverReserva({ id: 300 });
    });

    await screen.findByText("¡Reserva creada con exito!");
  });

 it("closes the modal and reloads the batches after a successful reservation", async () => {
  await renderizar();

  // Guardar cuántas llamadas hubo durante la carga inicial.
  const llamadasIniciales = mocks.obtenerLotes.mock.calls.length;

  fireEvent.click(
    screen.getAllByRole("button", { name: "Reservar" })[0],
  );

  fireEvent.change(screen.getByPlaceholderText("Ej: 50"), {
    target: { value: "30" },
  });

  fireEvent.submit(
    screen.getByTestId("modal").querySelector("form")!,
  );

  await waitFor(() => {
    expect(mocks.crearReserva).toHaveBeenCalledWith({
      lote_id: 1,
      comprador_id: 10,
      cantidad: 30,
    });
  });

  expect(
    await screen.findByText("¡Reserva creada con exito!"),
  ).not.toBeNull();

  // Esperar a que se ejecute el temporizador de cierre y recarga.
  await waitFor(
    () => {
      expect(screen.queryByTestId("modal")).toBeNull();
    },
    { timeout: 4000 },
  );

  // Comprobar que se solicitó nuevamente la lista de lotes.
  await waitFor(
    () => {
      expect(mocks.obtenerLotes.mock.calls.length).toBeGreaterThan(
        llamadasIniciales,
      );
    },
    { timeout: 4000 },
  );
});
});
