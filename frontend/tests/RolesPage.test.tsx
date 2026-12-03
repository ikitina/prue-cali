
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { Rol, Usuario } from "../src/types";
import RolesPage from "../src/pages/admin/RolesPage";

const mocks = vi.hoisted(() => ({
  obtenerRoles: vi.fn(),
  obtenerUsuarios: vi.fn(),
  registrarRol: vi.fn(),
  editarRolApi: vi.fn(),
  eliminarRolApi: vi.fn(),
  confirmar: vi.fn(),
}));

vi.mock("../src/services/api", () => ({
  obtenerRoles: mocks.obtenerRoles,
  obtenerUsuarios: mocks.obtenerUsuarios,
  registrarRol: mocks.registrarRol,
  editarRolApi: mocks.editarRolApi,
  eliminarRolApi: mocks.eliminarRolApi,
}));

vi.mock("../src/context/dialogosContexto", () => ({
  useDialogos: () => ({
    confirmar: mocks.confirmar,
  }),
}));

vi.mock("../src/components/common/Modal", () => ({
  default: ({
    isOpen,
    title,
    children,
    onClose,
  }: {
    isOpen: boolean;
    title: string;
    children: React.ReactNode;
    onClose: () => void;
  }) =>
    isOpen ? (
      <div role="dialog" aria-label={title}>
        <button type="button" onClick={onClose}>
          Cerrar modal
        </button>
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
      <div>
        <span>{message}</span>
        <button type="button" onClick={onClose}>
          Cerrar alerta
        </button>
      </div>
    ) : null,
}));

const rolesPrueba = [
  {
    id: 1,
    nombre: "Administrador",
    descripcion: "Control total del sistema",
    permisos: "Ver, Crear, Editar, Eliminar",
  },
  {
    id: 2,
    nombre: "Productor",
    descripcion: "Gestiona sus cultivos",
    permisos: "Ver, Crear",
  },
] as unknown as Rol[];

const usuariosPrueba = [
  { id: 1, nombre: "Usuario Uno", rol: "Administrador" },
  { id: 2, nombre: "Usuario Dos", rol: "Administrador" },
  { id: 3, nombre: "Usuario Tres", rol: "Productor" },
] as unknown as Usuario[];

const abrirFormularioCrear = () => {
  fireEvent.click(
    screen.getByRole("button", { name: /Nuevo Rol/i })
  );
};

const obtenerFila = (nombre: string) => {
  const elemento = screen.getByText(nombre);
  const fila = elemento.closest("tr");

  if (!fila) {
    throw new Error(`No se encontró la fila del rol ${nombre}`);
  }

  return within(fila);
};

describe("RolesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.obtenerRoles.mockResolvedValue(rolesPrueba);
    mocks.obtenerUsuarios.mockResolvedValue(usuariosPrueba);
    mocks.registrarRol.mockResolvedValue({ id: 3 });
    mocks.editarRolApi.mockResolvedValue({ id: 1 });
    mocks.eliminarRolApi.mockResolvedValue({});
    mocks.confirmar.mockResolvedValue(true);
  });

  afterEach(() => {
    cleanup();
  });

  it("debe mostrar el encabezado de gestión de roles", async () => {
    render(<RolesPage />);

    expect(
      screen.getByText(/Roles y permisos del equipo AgroDirecto/i)
    ).toBeTruthy();

    expect(
      screen.getByText(/Define los roles y permisos del sistema/i)
    ).toBeTruthy();

    await screen.findByText("Administrador");
  });

  it("debe cargar y mostrar los roles", async () => {
    render(<RolesPage />);

    expect(await screen.findByText("Administrador")).toBeTruthy();
    expect(screen.getByText("Productor")).toBeTruthy();
  });

  it("debe consultar los roles y usuarios al iniciar", async () => {
    render(<RolesPage />);

    await screen.findByText("Administrador");

    expect(mocks.obtenerRoles).toHaveBeenCalledTimes(1);
    expect(mocks.obtenerUsuarios).toHaveBeenCalledTimes(1);
  });

  it("debe mostrar la cantidad de usuarios asignados a cada rol", async () => {
    render(<RolesPage />);

    await screen.findByText("Administrador");

    const filaAdmin = obtenerFila("Administrador");
    const filaProductor = obtenerFila("Productor");

    expect(filaAdmin.getByText("2")).toBeTruthy();
    expect(filaProductor.getByText("1")).toBeTruthy();
  });

  it("debe mostrar el mensaje cuando no existen roles", async () => {
    mocks.obtenerRoles.mockResolvedValue([]);

    render(<RolesPage />);

    expect(
      await screen.findByText("Sin roles registrados.")
    ).toBeTruthy();
  });

  it("debe manejar un error al consultar los roles", async () => {
    mocks.obtenerRoles.mockRejectedValue(new Error("Error de conexión"));

    render(<RolesPage />);

    expect(
      await screen.findByText("Sin roles registrados.")
    ).toBeTruthy();
  });

  it("debe manejar un error al consultar los usuarios", async () => {
    mocks.obtenerUsuarios.mockRejectedValue(
      new Error("Error de usuarios")
    );

    render(<RolesPage />);

    expect(await screen.findByText("Administrador")).toBeTruthy();

    const filaAdmin = obtenerFila("Administrador");

    expect(filaAdmin.getByText("0")).toBeTruthy();
  });

  it("debe mostrar el formulario para crear un rol", async () => {
    render(<RolesPage />);

    await screen.findByText("Administrador");
    abrirFormularioCrear();

    expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe(
      "Nuevo Rol"
    );

    const nombre = screen.getByPlaceholderText(
      "Ej: Supervisor"
    ) as HTMLInputElement;

    const permisos = screen.getByPlaceholderText(
      "Ver, Crear, Editar, Eliminar"
    ) as HTMLInputElement;

    expect(nombre.value).toBe("");
    expect(permisos.value).toBe("Ver");
  });

  it("debe cerrar el formulario al pulsar Cancelar", async () => {
    render(<RolesPage />);

    await screen.findByText("Administrador");
    abrirFormularioCrear();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("debe cerrar el formulario mediante el botón de cierre del modal", async () => {
    render(<RolesPage />);

    await screen.findByText("Administrador");
    abrirFormularioCrear();

    fireEvent.click(
      screen.getByRole("button", { name: "Cerrar modal" })
    );

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("debe validar que el nombre del rol sea obligatorio", async () => {
    render(<RolesPage />);

    await screen.findByText("Administrador");
    abrirFormularioCrear();

    const nombre = screen.getByPlaceholderText("Ej: Supervisor");

    fireEvent.change(nombre, {
      target: { value: "   " },
    });

    fireEvent.submit(screen.getByRole("dialog").querySelector("form")!);

    expect(
      await screen.findByText("El nombre del rol es obligatorio.")
    ).toBeTruthy();

    expect(mocks.registrarRol).not.toHaveBeenCalled();
  });

  it("debe crear un rol con el siguiente ID disponible", async () => {
    render(<RolesPage />);

    await screen.findByText("Administrador");
    abrirFormularioCrear();

    fireEvent.change(
      screen.getByPlaceholderText("Ej: Supervisor"),
      { target: { value: "Supervisor" } }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Qué puede hacer este rol..."),
      { target: { value: "Supervisa operaciones" } }
    );

    fireEvent.change(
      screen.getByPlaceholderText("Ver, Crear, Editar, Eliminar"),
      { target: { value: "Ver, Crear, Editar" } }
    );

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(mocks.registrarRol).toHaveBeenCalledWith({
        id: 3,
        nombre: "Supervisor",
        descripcion: "Supervisa operaciones",
        permisos: "Ver, Crear, Editar",
      });
    });

    expect(
      await screen.findByText("Rol creado exitosamente.")
    ).toBeTruthy();

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("debe mostrar un error cuando falla la creación", async () => {
    mocks.registrarRol.mockRejectedValue(
      new Error("Error al registrar")
    );

    render(<RolesPage />);

    await screen.findByText("Administrador");
    abrirFormularioCrear();

    fireEvent.change(
      screen.getByPlaceholderText("Ej: Supervisor"),
      { target: { value: "Supervisor" } }
    );

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(
      await screen.findByText(/Error al registrar/i)
    ).toBeTruthy();

    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("debe abrir el formulario con los datos del rol seleccionado", async () => {
    render(<RolesPage />);

    await screen.findByText("Administrador");

    const fila = obtenerFila("Administrador");

    fireEvent.click(
      fila.getByRole("button", { name: /Editar/i })
    );

    expect(
      screen.getByRole("dialog").getAttribute("aria-label")
    ).toBe("Editar Rol #1");

    const nombre = screen.getByPlaceholderText(
      "Ej: Supervisor"
    ) as HTMLInputElement;

    expect(nombre.value).toBe("Administrador");

    const descripcion = screen.getByPlaceholderText(
      "Qué puede hacer este rol..."
    ) as HTMLTextAreaElement;

    expect(descripcion.value).toBe("Control total del sistema");
  });

  it("debe actualizar un rol existente", async () => {
    render(<RolesPage />);

    await screen.findByText("Administrador");

    const fila = obtenerFila("Administrador");

    fireEvent.click(
      fila.getByRole("button", { name: /Editar/i })
    );

    fireEvent.change(
      screen.getByPlaceholderText("Ej: Supervisor"),
      { target: { value: "Administrador General" } }
    );

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(mocks.editarRolApi).toHaveBeenCalledWith(1, {
        nombre: "Administrador General",
        descripcion: "Control total del sistema",
        permisos: "Ver, Crear, Editar, Eliminar",
      });
    });

    expect(
      await screen.findByText("Rol actualizado correctamente.")
    ).toBeTruthy();
  });

  it("debe mostrar un error cuando falla la actualización", async () => {
    mocks.editarRolApi.mockRejectedValue(
      new Error("Error al actualizar")
    );

    render(<RolesPage />);

    await screen.findByText("Administrador");

    const fila = obtenerFila("Administrador");

    fireEvent.click(
      fila.getByRole("button", { name: /Editar/i })
    );

    fireEvent.change(
      screen.getByPlaceholderText("Ej: Supervisor"),
      { target: { value: "Administrador Nuevo" } }
    );

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(
      await screen.findByText(/Error al actualizar/i)
    ).toBeTruthy();
  });

  it("debe solicitar confirmación antes de eliminar un rol", async () => {
    mocks.confirmar.mockResolvedValue(false);

    render(<RolesPage />);

    await screen.findByText("Administrador");

    const fila = obtenerFila("Administrador");

    fireEvent.click(
      fila.getByRole("button", { name: /Eliminar/i })
    );

    await waitFor(() => {
      expect(mocks.confirmar).toHaveBeenCalledTimes(1);
    });

    expect(mocks.eliminarRolApi).not.toHaveBeenCalled();
  });

  it("debe eliminar un rol cuando el usuario confirma", async () => {
    render(<RolesPage />);

    await screen.findByText("Administrador");

    const fila = obtenerFila("Administrador");

    fireEvent.click(
      fila.getByRole("button", { name: /Eliminar/i })
    );

    await waitFor(() => {
      expect(mocks.eliminarRolApi).toHaveBeenCalledWith(1);
    });

    expect(
      await screen.findByText("Rol eliminado.")
    ).toBeTruthy();
  });

  it("debe mostrar un error cuando falla la eliminación", async () => {
    mocks.eliminarRolApi.mockRejectedValue(
      new Error("No se pudo eliminar")
    );

    render(<RolesPage />);

    await screen.findByText("Administrador");

    const fila = obtenerFila("Administrador");

    fireEvent.click(
      fila.getByRole("button", { name: /Eliminar/i })
    );

    expect(
      await screen.findByText(/No se pudo eliminar/i)
    ).toBeTruthy();
  });
});
