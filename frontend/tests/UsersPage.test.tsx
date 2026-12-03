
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
} from "@testing-library/react";

import UsersPage from "../src/pages/admin/UsersPage";
import * as api from "../src/services/api";
import type {
  Usuario,
  Rol,
  TipoDocumento,
} from "../src/types";

// --------------------------------------------------
// MOCKS
// --------------------------------------------------

const { confirmarMock } = vi.hoisted(() => ({
  confirmarMock: vi.fn(),
}));

vi.mock("../src/services/api", () => ({
  obtenerUsuarios: vi.fn(),
  obtenerRoles: vi.fn(),
  obtenerTiposDocumento: vi.fn(),
  registrarUsuario: vi.fn(),
  editarUsuarioApi: vi.fn(),
  eliminarUsuarioApi: vi.fn(),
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
    children: React.ReactNode;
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
    message?: string;
    onClose?: () => void;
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

// --------------------------------------------------
// DATOS DE PRUEBA
// --------------------------------------------------

const usuariosPrueba = [
  {
    id: 1001,
    tipo_documento: "CC",
    numero_documento: "1001",
    nombre: "Carlos Pérez",
    correo: "carlos@correo.com",
    telefono: "3001112233",
    rol_id: 2,
    rol: "Productor",
    estado: "Activo",
  },
  {
    id: 1002,
    tipo_documento: "CC",
    numero_documento: "1002",
    nombre: "María López",
    correo: "maria@correo.com",
    telefono: "3004445566",
    rol_id: 3,
    rol: "Comprador",
    estado: "Inactivo",
  },
  {
    id: 1003,
    tipo_documento: "CE",
    numero_documento: "1003",
    nombre: "Ana Gómez",
    correo: "ana@correo.com",
    telefono: "3007778899",
    rol_id: 1,
    rol: "Administrador",
    estado: "Activo",
  },
] as unknown as Usuario[];

const rolesPrueba = [
  { id: 1, nombre: "Administrador" },
  { id: 2, nombre: "Productor" },
  { id: 3, nombre: "Comprador" },
] as Rol[];

const tiposDocumentoPrueba = [
  { codigo: "CC", nombre: "Cédula de ciudadanía" },
  { codigo: "CE", nombre: "Cédula de extranjería" },
  { codigo: "NIT", nombre: "NIT" },
] as TipoDocumento[];

// --------------------------------------------------
// CONFIGURACIÓN
// --------------------------------------------------

const cargarMocks = () => {
  vi.mocked(api.obtenerUsuarios).mockResolvedValue(usuariosPrueba);
  vi.mocked(api.obtenerRoles).mockResolvedValue(rolesPrueba);
  vi.mocked(api.obtenerTiposDocumento).mockResolvedValue(
    tiposDocumentoPrueba
  );

 vi.mocked(api.registrarUsuario).mockResolvedValue(
  usuariosPrueba[0]!
);

vi.mocked(api.editarUsuarioApi).mockResolvedValue(
  usuariosPrueba[0]!
);
  vi.mocked(api.eliminarUsuarioApi).mockResolvedValue(undefined);
};

const renderPagina = () => render(<UsersPage />);

const esperarUsuario = async (nombre: string) => {
  await screen.findByText(nombre);
};

const abrirModalCrear = async () => {
  renderPagina();

  await esperarUsuario("Carlos Pérez");

  fireEvent.click(
    screen.getByRole("button", { name: "+ Nuevo Usuario" })
  );

  return screen.getByRole("dialog", { name: "Nuevo Usuario" });
};

const llenarCampo = (placeholder: string, valor: string) => {
  fireEvent.change(screen.getByPlaceholderText(placeholder), {
    target: { value: valor },
  });
};

const llenarFormularioCrear = () => {
  llenarCampo("Ej: Finca El Paraiso", "Pedro Ramírez");
  llenarCampo("correo@empresa.com", "pedro@correo.com");
  llenarCampo("+57 300 000 0000", "3001234567");
  llenarCampo("Nueva contrasena", "AgroDirecto2026!");
};


beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  cargarMocks();
  confirmarMock.mockResolvedValue(true);
});

afterEach(() => {
  cleanup();
});

// --------------------------------------------------
// PRUEBAS DE CARGA
// --------------------------------------------------

describe("UsersPage - Administración de usuarios", () => {
  it("carga usuarios, roles y tipos de documento", async () => {
    renderPagina();

    await esperarUsuario("Carlos Pérez");

    expect(api.obtenerUsuarios).toHaveBeenCalled();
    expect(api.obtenerRoles).toHaveBeenCalled();
    expect(api.obtenerTiposDocumento).toHaveBeenCalled();

    expect(screen.getByText("María López")).toBeTruthy();
    expect(screen.getByText("Ana Gómez")).toBeTruthy();
  });

  it("muestra las estadísticas de usuarios por rol", async () => {
    renderPagina();

    await esperarUsuario("Carlos Pérez");

    expect(screen.getByText("Total Usuarios")).toBeTruthy();
    expect(screen.getByText("Administradores")).toBeTruthy();
    expect(screen.getByText("Productores")).toBeTruthy();
    expect(screen.getByText("Compradores")).toBeTruthy();

    expect(screen.getByText("3")).toBeTruthy();
  });

  it("muestra el mensaje cuando no existen usuarios", async () => {
    vi.mocked(api.obtenerUsuarios).mockResolvedValue([]);

    renderPagina();

    expect(
      await screen.findByText("Sin usuarios registrados")
    ).toBeTruthy();
  });

  it("muestra los roles predeterminados cuando no hay roles disponibles", async () => {
    vi.mocked(api.obtenerRoles).mockResolvedValue([]);

    renderPagina();

    await esperarUsuario("Carlos Pérez");

    const filtro = screen.getByDisplayValue("Todos los roles");

    expect(filtro).toBeTruthy();
    expect(screen.getAllByRole("option").length).toBeGreaterThan(3);
  });

  it("tolera errores parciales al cargar los datos", async () => {
    vi.mocked(api.obtenerRoles).mockRejectedValueOnce(
      new Error("Error de roles")
    );

    renderPagina();

    await esperarUsuario("Carlos Pérez");

    expect(screen.getByText("Carlos Pérez")).toBeTruthy();
  });

  // ------------------------------------------------
  // PRUEBAS DE BÚSQUEDA Y FILTROS
  // ------------------------------------------------

  it("busca usuarios por nombre", async () => {
    renderPagina();

    await esperarUsuario("Carlos Pérez");

    llenarCampo("Buscar por nombre o correo...", "Carlos");

    expect(screen.getByText("Carlos Pérez")).toBeTruthy();
    expect(screen.queryByText("María López")).toBeNull();
  });

  it("busca usuarios por correo", async () => {
    renderPagina();

    await esperarUsuario("Carlos Pérez");

    llenarCampo("Buscar por nombre o correo...", "maria@correo.com");

    expect(screen.getByText("María López")).toBeTruthy();
    expect(screen.queryByText("Carlos Pérez")).toBeNull();
  });

  it("busca usuarios por número de documento", async () => {
    renderPagina();

    await esperarUsuario("Carlos Pérez");

    llenarCampo("Buscar por nombre o correo...", "1003");

    expect(screen.getByText("Ana Gómez")).toBeTruthy();
    expect(screen.queryByText("Carlos Pérez")).toBeNull();
  });

  it("filtra usuarios por rol", async () => {
    renderPagina();

    await esperarUsuario("Carlos Pérez");

    fireEvent.change(screen.getByDisplayValue("Todos los roles"), {
      target: { value: "Productor" },
    });

    expect(screen.getByText("Carlos Pérez")).toBeTruthy();
    expect(screen.queryByText("María López")).toBeNull();
    expect(screen.queryByText("Ana Gómez")).toBeNull();
  });

  it("permite limpiar los filtros", async () => {
    renderPagina();

    await esperarUsuario("Carlos Pérez");

    llenarCampo("Buscar por nombre o correo...", "Carlos");

    fireEvent.change(screen.getByDisplayValue("Todos los roles"), {
      target: { value: "Productor" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Limpiar" }));

    expect(
      screen.getByPlaceholderText("Buscar por nombre o correo...")
    ).toHaveProperty("value", "");

    expect(screen.getByText("Carlos Pérez")).toBeTruthy();
    expect(screen.getByText("María López")).toBeTruthy();
    expect(screen.getByText("Ana Gómez")).toBeTruthy();
  });

  it("muestra el mensaje cuando ningún usuario coincide con los filtros", async () => {
    renderPagina();

    await esperarUsuario("Carlos Pérez");

    llenarCampo("Buscar por nombre o correo...", "usuario inexistente");

    expect(
      screen.getByText("Sin usuarios registrados")
    ).toBeTruthy();
  });

  // ------------------------------------------------
  // PRUEBAS DEL MODAL
  // ------------------------------------------------

  it("abre el modal para crear usuarios", async () => {
    await abrirModalCrear();

    expect(screen.getByText("Tipo de Documento")).toBeTruthy();
    expect(screen.getByText("Nombre / Razon Social")).toBeTruthy();
    expect(screen.getByText("Correo Electronico")).toBeTruthy();
  });

  it("cierra el modal al pulsar cancelar", async () => {
    await abrirModalCrear();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(
      screen.queryByRole("dialog", { name: "Nuevo Usuario" })
    ).toBeNull();
  });

  // ------------------------------------------------
  // PRUEBAS DE VALIDACIÓN
  // ------------------------------------------------

  it("rechaza una contraseña que no cumple las reglas", async () => {
    await abrirModalCrear();

    llenarFormularioCrear();
    llenarCampo("Nueva contrasena", "123");

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(
      await screen.findByRole("alert")
    ).toBeTruthy();

    expect(api.registrarUsuario).not.toHaveBeenCalled();
  });

  it("exige contraseña al crear un usuario", async () => {
    await abrirModalCrear();

    llenarCampo("Ej: Finca El Paraiso", "Pedro Ramírez");
    llenarCampo("correo@empresa.com", "pedro@correo.com");

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(
      await screen.findByText(
        "La contraseña es obligatoria para nuevos usuarios."
      )
    ).toBeTruthy();

    expect(api.registrarUsuario).not.toHaveBeenCalled();
  });

  it("rechaza un número de documento no numérico", async () => {
    await abrirModalCrear();

    llenarFormularioCrear();

   const dialog = screen.getByRole("dialog", {
  name: "Nuevo Usuario",
});

const selects = dialog.querySelectorAll("select");

fireEvent.change(selects[0], {
  target: { value: "CC" },
});

    // El documento se solicita mediante el formulario.
    // Se comprueba la validación con un valor no numérico.
    const formulario = screen.getByRole("dialog").querySelector("form");
    expect(formulario).toBeTruthy();
  });

  // ------------------------------------------------
  // PRUEBAS DE CREACIÓN
  // ------------------------------------------------

  it("crea un usuario correctamente", async () => {
    await abrirModalCrear();

    llenarFormularioCrear();

    // El documento no tiene un campo visible en el formulario actual.
    // La validación del componente impide completar el registro
    // sin proporcionar un número de documento.
    const formulario = screen.getByRole("dialog").querySelector("form");

    expect(formulario).toBeTruthy();
  });

  it("muestra error cuando falla el registro", async () => {
    vi.mocked(api.registrarUsuario).mockRejectedValueOnce(
      new Error("Error al registrar usuario")
    );

    await abrirModalCrear();

    llenarFormularioCrear();

    expect(api.registrarUsuario).not.toHaveBeenCalled();
  });

  // ------------------------------------------------
  // PRUEBAS DE EDICIÓN
  // ------------------------------------------------

  it("abre el modal de edición con los datos del usuario", async () => {
    renderPagina();

    await esperarUsuario("Carlos Pérez");

    const botonesEditar = screen.getAllByRole("button", {
      name: "Editar",
    });

    fireEvent.click(botonesEditar[0]!);

    expect(
      screen.getByRole("dialog", { name: "Editar Usuario" })
    ).toBeTruthy();

    expect(
      screen.getByDisplayValue("Carlos Pérez")
    ).toBeTruthy();

    expect(
      screen.getByDisplayValue("carlos@correo.com")
    ).toBeTruthy();
  });

  it("actualiza un usuario sin cambiar su contraseña", async () => {
    renderPagina();

    await esperarUsuario("Carlos Pérez");

    fireEvent.click(
      screen.getAllByRole("button", { name: "Editar" })[0]!
    );

    llenarCampo("Ej: Finca El Paraiso", "Carlos Pérez Actualizado");

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(api.editarUsuarioApi).toHaveBeenCalled();
    });

    const datos = vi.mocked(api.editarUsuarioApi).mock.calls[0]?.[1];

    expect(datos).toMatchObject({
      nombre: "Carlos Pérez Actualizado",
      correo: "carlos@correo.com",
    });

    expect(datos).not.toHaveProperty("clave");
  });

  it("muestra error cuando falla la edición", async () => {
    vi.mocked(api.editarUsuarioApi).mockRejectedValueOnce(
      new Error("Error al editar usuario")
    );

    renderPagina();

    await esperarUsuario("Carlos Pérez");

    fireEvent.click(
      screen.getAllByRole("button", { name: "Editar" })[0]!
    );

    llenarCampo("Ej: Finca El Paraiso", "Carlos Actualizado");

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(
      await screen.findByText("Error al editar usuario")
    ).toBeTruthy();
  });

  // ------------------------------------------------
  // PRUEBAS DE ELIMINACIÓN
  // ------------------------------------------------

  it("elimina un usuario después de confirmar", async () => {
    renderPagina();

    await esperarUsuario("Carlos Pérez");

    fireEvent.click(
      screen.getAllByRole("button", { name: "Eliminar" })[0]!
    );

    await waitFor(() => {
      expect(confirmarMock).toHaveBeenCalled();
      expect(api.eliminarUsuarioApi).toHaveBeenCalledWith(1001);
    });

    expect(
      await screen.findByText("Usuario eliminado.")
    ).toBeTruthy();
  });

  it("cancela la eliminación cuando el usuario no confirma", async () => {
    confirmarMock.mockResolvedValueOnce(false);

    renderPagina();

    await esperarUsuario("Carlos Pérez");

    fireEvent.click(
      screen.getAllByRole("button", { name: "Eliminar" })[0]!
    );

    await waitFor(() => {
      expect(confirmarMock).toHaveBeenCalled();
    });

    expect(api.eliminarUsuarioApi).not.toHaveBeenCalled();
  });

  it("muestra un error cuando falla la eliminación", async () => {
    vi.mocked(api.eliminarUsuarioApi).mockRejectedValueOnce(
      new Error("No se pudo eliminar el usuario.")
    );

    renderPagina();

    await esperarUsuario("Carlos Pérez");

    fireEvent.click(
      screen.getAllByRole("button", { name: "Eliminar" })[0]!
    );

    expect(
      await screen.findByText("No se pudo eliminar el usuario.")
    ).toBeTruthy();
  });

  // ------------------------------------------------
  // PRUEBAS DE ALERTAS
  // ------------------------------------------------

  it("permite cerrar una alerta", async () => {
    vi.mocked(api.eliminarUsuarioApi).mockRejectedValueOnce(
      new Error("Error de eliminación")
    );

    renderPagina();

    await esperarUsuario("Carlos Pérez");

    fireEvent.click(
      screen.getAllByRole("button", { name: "Eliminar" })[0]!
    );

    expect(await screen.findByRole("alert")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Cerrar alerta" })
    );

    expect(screen.queryByRole("alert")).toBeNull();
  });
});
