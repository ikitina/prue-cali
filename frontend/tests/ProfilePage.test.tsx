
import "@testing-library/jest-dom/vitest";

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

import ProfilePage from "../src/pages/shared/ProfilePage";

// ============================================================
// MOCKS
// ============================================================

const mocks = vi.hoisted(() => ({
  user: {
    id: 1,
    nombre: "Usuario de prueba",
    rol: "Comprador",
  } as {
    id: number;
    nombre: string;
    rol: string;
  } | null,

  setUser: vi.fn(),

  obtenerMiPerfil: vi.fn(),
  editarUsuarioApi: vi.fn(),
  obtenerTiposDocumento: vi.fn(),
  cambiarClave: vi.fn(),

  claveEsValida: vi.fn(),
  mensajeError: vi.fn(),
}));

vi.mock("../src/context/authContexto", () => ({
  useAuth: () => ({
    user: mocks.user,
    setUser: mocks.setUser,
  }),
}));

vi.mock("../src/services/api", () => ({
  obtenerMiPerfil: mocks.obtenerMiPerfil,
  editarUsuarioApi: mocks.editarUsuarioApi,
  obtenerTiposDocumento: mocks.obtenerTiposDocumento,
  cambiarClave: mocks.cambiarClave,
}));

vi.mock("../src/utils/password", () => ({
  claveEsValida: mocks.claveEsValida,
  MENSAJE_REGLAS_CLAVE:
    "La contraseña no cumple las reglas de seguridad.",
}));

vi.mock("../src/utils/errores", () => ({
  mensajeError: mocks.mensajeError,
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
        <button onClick={onClose}>Cerrar alerta</button>
      </div>
    ) : null,
}));

// ============================================================
// DATOS DE PRUEBA
// ============================================================

const perfilMock = {
  nombre: "María Productora",
  tipo_documento: "CC",
  numero_documento: "123456789",
  correo: "maria@correo.com",
  telefono: "3001234567",
  direccion: "Calle 10",
  ciudad: "Bogotá",
  foto_url: "https://ejemplo.com/foto.jpg",
  descripcion: "Productora agrícola",
  nombre_finca: "Finca El Paraíso",
  cultivos_principales: "Café y aguacate",
  latitud: 4.6097,
  longitud: -74.0817,
};

const tiposDocumentoMock = [
  {
    codigo: "CC",
    nombre: "Cédula de ciudadanía",
  },
  {
    codigo: "CE",
    nombre: "Cédula de extranjería",
  },
];

// ============================================================
// UTILIDADES
// ============================================================

async function renderPerfil(
  rol: "Comprador" | "Productor" = "Comprador",
) {
  mocks.user = {
    id: 1,
    nombre: "Usuario de prueba",
    rol,
  };

  mocks.obtenerTiposDocumento.mockResolvedValue(
    tiposDocumentoMock,
  );

  mocks.obtenerMiPerfil.mockResolvedValue(perfilMock);

  const resultado = render(<ProfilePage />);

  await screen.findByRole("heading", {
    name: "Mi Perfil",
  });

  return resultado;
}

function cambiarCampo(
  etiqueta: string,
  valor: string,
) {
  const label = screen.getByText(etiqueta, {
    selector: "label",
  });

  const contenedor = label.parentElement;

  const campo = contenedor?.querySelector(
    "input, textarea, select",
  );

  if (!campo) {
    throw new Error(
      `No se encontró el campo asociado a: ${etiqueta}`,
    );
  }

  fireEvent.change(campo, {
    target: { value: valor },
  });
}

// ============================================================
// CONFIGURACIÓN
// ============================================================

beforeEach(() => {
  vi.clearAllMocks();

  mocks.user = {
    id: 1,
    nombre: "Usuario de prueba",
    rol: "Comprador",
  };

  mocks.obtenerTiposDocumento.mockResolvedValue(
    tiposDocumentoMock,
  );

  mocks.obtenerMiPerfil.mockResolvedValue(perfilMock);

  mocks.editarUsuarioApi.mockResolvedValue({
    ok: true,
  });

  mocks.cambiarClave.mockResolvedValue({
    ok: true,
  });

  mocks.claveEsValida.mockReturnValue(true);

  mocks.mensajeError.mockImplementation(
    (_error: unknown, fallback: string) => fallback,
  );

  vi.stubGlobal("sessionStorage", {
    setItem: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// ============================================================
// CARGA DEL PERFIL
// ============================================================

describe("ProfilePage - Carga del perfil", () => {
  it("muestra el indicador de carga inicialmente", () => {
    mocks.obtenerTiposDocumento.mockReturnValue(
      new Promise(() => {}),
    );

    render(<ProfilePage />);

    expect(
      screen.getByText("Cargando perfil..."),
    ).toBeInTheDocument();
  });

  it("carga los datos personales del usuario", async () => {
    await renderPerfil();

    expect(mocks.obtenerMiPerfil).toHaveBeenCalledTimes(1);

    expect(
      screen.getByDisplayValue("María Productora"),
    ).toBeInTheDocument();

    expect(
      screen.getByDisplayValue("maria@correo.com"),
    ).toBeInTheDocument();

    expect(
      screen.getByDisplayValue("123456789"),
    ).toBeInTheDocument();

    expect(
      screen.getByDisplayValue("3001234567"),
    ).toBeInTheDocument();
  });

  it("carga los tipos de documento", async () => {
    await renderPerfil();

    expect(mocks.obtenerTiposDocumento).toHaveBeenCalled();

    expect(
      screen.getByRole("option", {
        name: "Cédula de ciudadanía",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("option", {
        name: "Cédula de extranjería",
      }),
    ).toBeInTheDocument();
  });

  it("maneja una respuesta vacía de tipos de documento", async () => {
    mocks.obtenerTiposDocumento.mockResolvedValue(null);

    await renderPerfil();

    expect(
      screen.getByRole("heading", {
        name: "Mi Perfil",
      }),
    ).toBeInTheDocument();
  });

  it("maneja un error al consultar tipos de documento", async () => {
    mocks.obtenerTiposDocumento.mockRejectedValue(
      new Error("Error de documentos"),
    );

    await renderPerfil();

    expect(
      screen.getByRole("heading", {
        name: "Mi Perfil",
      }),
    ).toBeInTheDocument();
  });

  it("maintains the interface when the profile query fails", async () => {
  mocks.obtenerMiPerfil.mockRejectedValue(
    new Error("Error de perfil")
  );

  await renderPerfil();

  expect(
    screen.getByRole("heading", { name: "Mi Perfil" })
  ).toBeInTheDocument();

  expect(
    screen.getByRole("heading", { name: "Datos Personales" })
  ).toBeInTheDocument();

  expect(
    screen.getByDisplayValue("María Productora")
  ).toBeInTheDocument();
});

  it("maneja una respuesta sin datos de perfil", async () => {
    mocks.obtenerMiPerfil.mockResolvedValue(null);

    await renderPerfil();

    expect(
      screen.getByRole("heading", {
        name: "Mi Perfil",
      }),
    ).toBeInTheDocument();
  });

  it("muestra los datos de finca cuando el usuario es productor", async () => {
    await renderPerfil("Productor");

    expect(
      screen.getByRole("heading", {
        name: "Perfil de Finca",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByDisplayValue("Finca El Paraíso"),
    ).toBeInTheDocument();

    expect(
      screen.getByDisplayValue("Café y aguacate"),
    ).toBeInTheDocument();

    expect(
      screen.getByDisplayValue("4.6097"),
    ).toBeInTheDocument();
  });

  it("no muestra el perfil de finca a un comprador", async () => {
    await renderPerfil("Comprador");

    expect(
      screen.queryByRole("heading", {
        name: "Perfil de Finca",
      }),
    ).not.toBeInTheDocument();
  });
});

// ============================================================
// EDICIÓN DE DATOS PERSONALES
// ============================================================

describe("ProfilePage - Datos personales", () => {
  it("permite modificar los datos personales", async () => {
    await renderPerfil();

    cambiarCampo("Nombre completo / Establecimiento", "Nuevo Nombre");
    cambiarCampo("Telefono", "3112223344");
    cambiarCampo("Direccion", "Nueva dirección");
    cambiarCampo("Ciudad", "Medellín");
    cambiarCampo("Foto de perfil (URL)", "https://nuevo.com/foto.jpg");
    cambiarCampo("Descripcion", "Nueva descripción");

    expect(
      screen.getByDisplayValue("Nuevo Nombre"),
    ).toBeInTheDocument();

    expect(
      screen.getByDisplayValue("3112223344"),
    ).toBeInTheDocument();

    expect(
      screen.getByDisplayValue("Medellín"),
    ).toBeInTheDocument();
  });

  it("no permite guardar si el nombre está vacío", async () => {
    await renderPerfil();

    cambiarCampo("Nombre completo / Establecimiento", "   ");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Guardar Cambios",
      }),
    );

    expect(
      await screen.findByText("El nombre es obligatorio."),
    ).toBeInTheDocument();

    expect(mocks.editarUsuarioApi).not.toHaveBeenCalled();
  });

  it("no permite guardar si el documento está vacío", async () => {
    await renderPerfil();

    cambiarCampo("Numero de documento", " ");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Guardar Cambios",
      }),
    );

    expect(
      await screen.findByText(
        "El numero de documento es obligatorio.",
      ),
    ).toBeInTheDocument();

    expect(mocks.editarUsuarioApi).not.toHaveBeenCalled();
  });

  it("guarda los cambios del perfil correctamente", async () => {
    await renderPerfil();

    cambiarCampo("Nombre completo / Establecimiento", "Nuevo Nombre");
    cambiarCampo("Telefono", "3112223344");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Guardar Cambios",
      }),
    );

    await waitFor(() => {
      expect(mocks.editarUsuarioApi).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          nombre: "Nuevo Nombre",
          telefono: "3112223344",
        }),
      );
    });

    expect(
      await screen.findByText(
        "¡Perfil actualizado con exito!",
      ),
    ).toBeInTheDocument();

    expect(sessionStorage.setItem).toHaveBeenCalledWith(
      "usuario_nombre",
      "Nuevo Nombre",
    );

    expect(mocks.setUser).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: "Nuevo Nombre",
      }),
    );
  });

  it("permite cambiar el tipo de documento", async () => {
    await renderPerfil();

    const label = screen.getByText("Tipo de documento", {
      selector: "label",
    });

    const select = label.parentElement?.querySelector("select");

    if (!select) {
      throw new Error("No se encontró el selector de documento");
    }

    fireEvent.change(select, {
      target: { value: "CE" },
    });

    expect(select).toHaveValue("CE");
  });

  it("displays an error when saving the profile fails", async () => {
  mocks.editarUsuarioApi.mockRejectedValue(
    new Error("Error al guardar"),
  );

  await renderPerfil();

  fireEvent.click(
    screen.getByRole("button", {
      name: "Guardar Cambios",
    }),
  );

  expect(
    await screen.findByRole("alert"),
  ).toHaveTextContent(
    "No se pudo actualizar: Error desconocido",
  );

  expect(mocks.mensajeError).toHaveBeenCalled();
});

  it("permite cerrar la alerta del perfil", async () => {
    await renderPerfil();

    cambiarCampo("Nombre completo / Establecimiento", "");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Guardar Cambios",
      }),
    );

    expect(
      await screen.findByText("El nombre es obligatorio."),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Cerrar alerta",
      }),
    );

    expect(
      screen.queryByText("El nombre es obligatorio."),
    ).not.toBeInTheDocument();
  });
});

// ============================================================
// PERFIL DEL PRODUCTOR
// ============================================================

describe("ProfilePage - Perfil de finca", () => {
  it("permite editar los datos de la finca", async () => {
    await renderPerfil("Productor");

    cambiarCampo("Nombre de la finca", "Finca Nueva");
    cambiarCampo("Cultivos principales", "Maíz y café");
    cambiarCampo("Latitud", "5.1234");
    cambiarCampo("Longitud", "-73.1234");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Guardar Datos de Finca",
      }),
    );

    await waitFor(() => {
      expect(mocks.editarUsuarioApi).toHaveBeenCalledWith(
        1,
        {
          nombre_finca: "Finca Nueva",
          cultivos_principales: "Maíz y café",
          latitud: 5.1234,
          longitud: -73.1234,
        },
      );
    });

    expect(
      await screen.findByText(
        "¡Datos de finca actualizados con exito!",
      ),
    ).toBeInTheDocument();
  });

  it("permite guardar la finca sin coordenadas", async () => {
    await renderPerfil("Productor");

    cambiarCampo("Nombre de la finca", "Finca Sin GPS");
    cambiarCampo("Cultivos principales", "Café y aguacate");
    cambiarCampo("Latitud", "");
    cambiarCampo("Longitud", "");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Guardar Datos de Finca",
      }),
    );

    await waitFor(() => {
      expect(mocks.editarUsuarioApi).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          nombre_finca: "Finca Sin GPS",
          cultivos_principales: "Café y aguacate",
        }),
      );
    });

    const datosEnviados = mocks.editarUsuarioApi.mock.calls[0][1];

    expect(datosEnviados.latitud).toBeUndefined();
    expect(datosEnviados.longitud).toBeUndefined();
  });

  it("muestra un error si falla el guardado de la finca", async () => {
    mocks.editarUsuarioApi.mockRejectedValue(
      new Error("Error de finca"),
    );

    await renderPerfil("Productor");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Guardar Datos de Finca",
      }),
    );

    expect(
      await screen.findByText(
        "No se pudo actualizar: Error desconocido",
      ),
    ).toBeInTheDocument();
  });

  it("permite cerrar la alerta de finca", async () => {
    mocks.editarUsuarioApi.mockRejectedValue(
      new Error("Error de finca"),
    );

    await renderPerfil("Productor");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Guardar Datos de Finca",
      }),
    );

    expect(
      await screen.findByText(
        "No se pudo actualizar: Error desconocido",
      ),
    ).toBeInTheDocument();

    const botonesCerrar = screen.getAllByRole("button", {
      name: "Cerrar alerta",
    });

    fireEvent.click(botonesCerrar[0]);

    expect(
      screen.queryByText(
        "No se pudo actualizar: Error desconocido",
      ),
    ).not.toBeInTheDocument();
  });
});

// ============================================================
// GEOLOCALIZACIÓN
// ============================================================

describe("ProfilePage - Geolocalización", () => {
  it("muestra un error cuando el navegador no soporta geolocalización", async () => {
    await renderPerfil("Productor");

    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: undefined,
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: /Usar mi ubicación actual/,
      }),
    );

    expect(
      await screen.findByText(
        "Tu navegador no soporta geolocalización.",
      ),
    ).toBeInTheDocument();
  });

  it("actualiza las coordenadas cuando obtiene la ubicación", async () => {
    await renderPerfil("Productor");

    const getCurrentPosition = vi.fn(
      (success: PositionCallback) => {
        success({
          coords: {
            latitude: 4.1234567,
            longitude: -74.1234567,
          },
        } as GeolocationPosition);
      },
    );

    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition,
      },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: /Usar mi ubicación actual/,
      }),
    );

    expect(getCurrentPosition).toHaveBeenCalled();

    await waitFor(() => {
      expect(
        screen.getByPlaceholderText("Ej: 4.6097"),
      ).toHaveValue(4.123457);

      expect(
        screen.getByPlaceholderText("Ej: -74.0817"),
      ).toHaveValue(-74.123457);
    });
  });

  it("muestra un error cuando falla la geolocalización", async () => {
    await renderPerfil("Productor");

    const getCurrentPosition = vi.fn(
      (
        _success: PositionCallback,
        error: PositionErrorCallback,
      ) => {
        error({
          code: 1,
          message: "Permiso denegado",
        } as GeolocationPositionError);
      },
    );

    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition,
      },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: /Usar mi ubicación actual/,
      }),
    );

    expect(
      await screen.findByText(
        "No se pudo obtener tu ubicación. Ingrésala manualmente.",
      ),
    ).toBeInTheDocument();
  });
});

// ============================================================
// CAMBIO DE CONTRASEÑA
// ============================================================

describe("ProfilePage - Seguridad y contraseña", () => {
  async function completarContrasenas(
    actual: string,
    nueva: string,
    confirmar: string,
  ) {
    await renderPerfil();

    const campos = document.querySelectorAll(
      ".contenedor-password input",
    );

    fireEvent.change(campos[0], {
      target: { value: actual },
    });

    fireEvent.change(campos[1], {
      target: { value: nueva },
    });

    fireEvent.change(campos[2], {
      target: { value: confirmar },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Actualizar Contraseña",
      }),
    );
  }

  it("valida que todos los campos estén completos", async () => {
    await renderPerfil();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Actualizar Contraseña",
      }),
    );

    expect(
      await screen.findByText(
        "Complete todos los campos.",
      ),
    ).toBeInTheDocument();

    expect(mocks.cambiarClave).not.toHaveBeenCalled();
  });

  it("valida que las contraseñas coincidan", async () => {
    await completarContrasenas(
      "ClaveActual123!",
      "NuevaClave123!",
      "OtraClave123!",
    );

    expect(
      await screen.findByText(
        "Las contraseñas nuevas no coinciden.",
      ),
    ).toBeInTheDocument();

    expect(mocks.cambiarClave).not.toHaveBeenCalled();
  });

  it("valida las reglas de seguridad de la contraseña", async () => {
    mocks.claveEsValida.mockReturnValue(false);

    await completarContrasenas(
      "ClaveActual123!",
      "clave",
      "clave",
    );

    expect(mocks.claveEsValida).toHaveBeenCalledWith(
      "clave",
    );

    expect(
      await screen.findByText(
        "La contraseña no cumple las reglas de seguridad.",
      ),
    ).toBeInTheDocument();

    expect(mocks.cambiarClave).not.toHaveBeenCalled();
  });

  it("cambia la contraseña correctamente", async () => {
    await completarContrasenas(
      "ClaveActual123!",
      "NuevaClave123!",
      "NuevaClave123!",
    );

    await waitFor(() => {
      expect(mocks.cambiarClave).toHaveBeenCalledWith(
        "ClaveActual123!",
        "NuevaClave123!",
      );
    });

    expect(
      await screen.findByText(
        "¡Contraseña actualizada con exito!",
      ),
    ).toBeInTheDocument();

    const campos = document.querySelectorAll(
      ".contenedor-password input",
    );

    expect(campos[0]).toHaveValue("");
    expect(campos[1]).toHaveValue("");
    expect(campos[2]).toHaveValue("");
  });

  it("muestra un error cuando falla el cambio de contraseña", async () => {
    mocks.cambiarClave.mockRejectedValue(
      new Error("Error de contraseña"),
    );

    await completarContrasenas(
      "ClaveActual123!",
      "NuevaClave123!",
      "NuevaClave123!",
    );

    expect(
      await screen.findByText(
        "Error al actualizar contraseña.",
      ),
    ).toBeInTheDocument();

    expect(mocks.mensajeError).toHaveBeenCalled();
  });

  it("permite mostrar y ocultar la contraseña actual", async () => {
    await renderPerfil();

    const campos = document.querySelectorAll(
      ".contenedor-password input",
    );

    const botones = screen.getAllByTitle(
      "Mostrar/ocultar contraseña",
    );

    expect(campos[0]).toHaveAttribute("type", "password");

    fireEvent.click(botones[0]);

    expect(campos[0]).toHaveAttribute("type", "text");

    fireEvent.click(botones[0]);

    expect(campos[0]).toHaveAttribute("type", "password");
  });

  it("permite mostrar y ocultar la nueva contraseña", async () => {
    await renderPerfil();

    const campos = document.querySelectorAll(
      ".contenedor-password input",
    );

    const botones = screen.getAllByTitle(
      "Mostrar/ocultar contraseña",
    );

    fireEvent.click(botones[1]);

    expect(campos[1]).toHaveAttribute("type", "text");

    fireEvent.click(botones[1]);

    expect(campos[1]).toHaveAttribute("type", "password");
  });

  it("permite mostrar y ocultar la confirmación de contraseña", async () => {
    await renderPerfil();

    const campos = document.querySelectorAll(
      ".contenedor-password input",
    );

    const botones = screen.getAllByTitle(
      "Mostrar/ocultar contraseña",
    );

    fireEvent.click(botones[2]);

    expect(campos[2]).toHaveAttribute("type", "text");

    fireEvent.click(botones[2]);

    expect(campos[2]).toHaveAttribute("type", "password");
  });

  it("permite cerrar la alerta de contraseña", async () => {
    await renderPerfil();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Actualizar Contraseña",
      }),
    );

    expect(
      await screen.findByText(
        "Complete todos los campos.",
      ),
    ).toBeInTheDocument();

    const botonesCerrar = screen.getAllByRole("button", {
      name: "Cerrar alerta",
    });

    fireEvent.click(botonesCerrar[0]);

    expect(
      screen.queryByText(
        "Complete todos los campos.",
      ),
    ).not.toBeInTheDocument();
  });
});

// ============================================================
// RESUMEN DE CUENTA
// ============================================================

describe("ProfilePage - Resumen de cuenta", () => {
  it("muestra el rol del comprador", async () => {
    await renderPerfil("Comprador");

    expect(
      screen.getByText("Comprador"),
    ).toBeInTheDocument();
  });

  it("muestra el rol del productor", async () => {
    await renderPerfil("Productor");

    expect(
      screen.getByText("Productor"),
    ).toBeInTheDocument();
  });

  it("muestra el correo como campo de solo lectura", async () => {
    await renderPerfil();

    const correo = screen.getByDisplayValue(
      "maria@correo.com",
    );

    expect(correo).toHaveAttribute("readonly");
  });
});
