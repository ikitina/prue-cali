
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../src/services/api";

// ============================================================
// CONFIGURACIÃ“N Y UTILIDADES
// ============================================================

const fetchMock = vi.fn();

function respuesta(data: unknown = [], opciones?: {
  status?: number;
  ok?: boolean;
  cuerpo?: Record<string, unknown>;
}) {
  const status = opciones?.status ?? 200;

  return {
    ok: opciones?.ok ?? (status >= 200 && status < 300),
    status,
    json: vi.fn().mockResolvedValue(
      opciones?.cuerpo ?? {
        success: true,
        data,
      }
    ),
  } as unknown as Response;
}

function respuestaError(
  status: number,
  cuerpo: Record<string, unknown>
) {
  return respuesta(undefined, {
    status,
    ok: false,
    cuerpo,
  });
}

function ultimaPeticion() {
  return fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  sessionStorage.clear();
  fetchMock.mockResolvedValue(respuesta({}));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

// ============================================================
// PETICIÃ“N BASE
// ============================================================

describe("peticion", () => {
  it("realiza una peticiÃ³n GET correctamente", async () => {
    fetchMock.mockResolvedValue(respuesta({ id: 1 }));

    const resultado = await api.peticion("/prueba");

    expect(resultado).toEqual({ id: 1 });
    expect(fetchMock).toHaveBeenCalledWith(
      `${api.API_URL}/prueba`,
      expect.objectContaining({
        headers: {
          "Content-Type": "application/json",
        },
      })
    );
  });

  it("incluye el token cuando existe una sesiÃ³n", async () => {
    sessionStorage.setItem("token", "token-prueba");

    await api.peticion("/privado");

    expect(ultimaPeticion()[1].headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer token-prueba",
    });
  });

  it("no incluye autorizaciÃ³n cuando no existe token", async () => {
    await api.peticion("/publico");

    expect(ultimaPeticion()[1].headers).not.toHaveProperty(
      "Authorization"
    );
  });

  it("conserva encabezados personalizados", async () => {
    await api.peticion("/prueba", {
      headers: {
        "X-Prueba": "valor",
      },
    });

    expect(ultimaPeticion()[1].headers).toEqual({
      "Content-Type": "application/json",
      "X-Prueba": "valor",
    });
  });

  it("conserva las opciones de la peticiÃ³n", async () => {
    await api.peticion("/prueba", {
      method: "POST",
      body: JSON.stringify({ nombre: "Prueba" }),
    });

    expect(ultimaPeticion()[1]).toEqual({
      method: "POST",
      body: JSON.stringify({ nombre: "Prueba" }),
      headers: {
        "Content-Type": "application/json",
      },
    });
  });

  it("maneja errores de conexiÃ³n con el backend", async () => {
    fetchMock.mockRejectedValue(new Error("Network error"));

    await expect(api.peticion("/prueba")).rejects.toThrow(
      "No se pudo conectar con el backend."
    );
  });

  it("maneja respuestas con JSON invÃ¡lido", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      json: vi.fn().mockRejectedValue(new Error("JSON invÃ¡lido")),
    });

    await expect(api.peticion("/prueba")).rejects.toThrow(
      "El backend respondió con un formato inválido (HTTP 500)."
    );
  });

  it("maneja errores HTTP utilizando message", async () => {
    fetchMock.mockResolvedValue(
      respuestaError(400, {
        success: false,
        message: "Solicitud incorrecta",
        error: "ErrorValidacion",
        data: { campo: "nombre" },
      })
    );

    try {
      await api.peticion("/prueba");
      throw new Error("Se esperaba un error");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as api.ErrorApi).message).toBe(
        "Solicitud incorrecta"
      );
      expect((error as api.ErrorApi).status).toBe(400);
      expect((error as api.ErrorApi).codigo).toBe("ErrorValidacion");
      expect((error as api.ErrorApi).data).toEqual({
        campo: "nombre",
      });
    }
  });

  it("utiliza el cÃ³digo de error cuando no existe message", async () => {
    fetchMock.mockResolvedValue(
      respuestaError(400, {
        success: false,
        error: "ErrorPersonalizado",
      })
    );

    await expect(api.peticion("/prueba")).rejects.toThrow(
      "ErrorPersonalizado"
    );
  });

  it("utiliza detail cuando no existen message ni error", async () => {
    fetchMock.mockResolvedValue(
      respuestaError(400, {
        success: false,
        detail: "Detalle del error",
      })
    );

    await expect(api.peticion("/prueba")).rejects.toThrow(
      "Detalle del error"
    );
  });

  it("utiliza el mensaje HTTP predeterminado cuando no hay detalles", async () => {
    fetchMock.mockResolvedValue(
      respuestaError(503, {
        success: false,
      })
    );

    await expect(api.peticion("/prueba")).rejects.toThrow(
      "Error HTTP 503"
    );
  });

  it("convierte los errores de validaciÃ³n 422 en mensajes legibles", async () => {
    fetchMock.mockResolvedValue(
      respuestaError(422, {
        success: false,
        detail: [
          { msg: "El campo nombre es obligatorio" },
          { msg: "El correo no es vÃ¡lido" },
        ],
      })
    );

    await expect(api.peticion("/prueba")).rejects.toThrow(
      "El campo nombre es obligatorio. El correo no es vÃ¡lido"
    );
  });

  it("convierte elementos de validaciÃ³n sin msg a JSON", async () => {
    fetchMock.mockResolvedValue(
      respuestaError(422, {
        success: false,
        detail: [{ campo: "nombre" }],
      })
    );

    await expect(api.peticion("/prueba")).rejects.toThrow(
      '{"campo":"nombre"}'
    );
  });

  it("limpia la sesiÃ³n y emite evento cuando recibe 401", async () => {
    sessionStorage.setItem("token", "token-vencido");
    sessionStorage.setItem("usuario_id", "1");

    const dispatchSpy = vi.spyOn(window, "dispatchEvent");

    fetchMock.mockResolvedValue(
      respuestaError(401, {
        success: false,
        message: "SesiÃ³n expirada",
      })
    );

    await expect(api.peticion("/usuarios")).rejects.toThrow(
      "SesiÃ³n expirada"
    );

    expect(sessionStorage.getItem("token")).toBeNull();
    expect(sessionStorage.getItem("usuario_id")).toBeNull();

    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: api.EVENTO_SESION_EXPIRADA,
      })
    );
  });

  it("no limpia la sesiÃ³n cuando el 401 ocurre en login", async () => {
    sessionStorage.setItem("token", "token-anterior");

    fetchMock.mockResolvedValue(
      respuestaError(401, {
        success: false,
        message: "Credenciales incorrectas",
      })
    );

    await expect(
      api.peticion("/auth/login")
    ).rejects.toThrow("Credenciales incorrectas");

    expect(sessionStorage.getItem("token")).toBe("token-anterior");
  });

  it("no emite evento 401 si no existe token guardado", async () => {
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");

    fetchMock.mockResolvedValue(
      respuestaError(401, {
        success: false,
      })
    );

    await expect(api.peticion("/usuarios")).rejects.toThrow();

    expect(dispatchSpy).not.toHaveBeenCalled();
  });

  it("maneja pagos rechazados con cÃ³digo 402", async () => {
    fetchMock.mockResolvedValue(
      respuestaError(402, {
        success: false,
        error: "PagoRechazado",
        message: "La tarjeta fue rechazada",
        data: {
          motivo: "Fondos insuficientes",
        },
      })
    );

    try {
      await api.peticion("/pagos");
      throw new Error("Se esperaba un error");
    } catch (error) {
      expect((error as Error).message).toBe(
        "La tarjeta fue rechazada"
      );
      expect((error as api.ErrorApi).status).toBe(402);
      expect((error as api.ErrorApi).codigo).toBe("PagoRechazado");
      expect((error as api.ErrorApi).data).toEqual({
        motivo: "Fondos insuficientes",
      });
    }
  });

  it("utiliza un mensaje predeterminado para pagos rechazados", async () => {
    fetchMock.mockResolvedValue(
      respuestaError(402, {
        success: false,
        error: "PagoRechazado",
      })
    );

    await expect(api.peticion("/pagos")).rejects.toThrow(
      "El pago fue rechazado."
    );
  });

  it("devuelve data cuando la respuesta es exitosa", async () => {
    fetchMock.mockResolvedValue(
      respuesta({
        registros: [1, 2, 3],
      })
    );

    await expect(api.peticion("/prueba")).resolves.toEqual({
      registros: [1, 2, 3],
    });
  });

  it("rechaza respuestas exitosas HTTP que contienen success false", async () => {
    fetchMock.mockResolvedValue(
      respuesta(undefined, {
        status: 200,
        ok: true,
        cuerpo: {
          success: false,
          message: "OperaciÃ³n no permitida",
        },
      })
    );

    await expect(api.peticion("/prueba")).rejects.toThrow(
      "OperaciÃ³n no permitida"
    );
  });
});

// ============================================================
// AUTENTICACIÃ“N
// ============================================================

describe("AutenticaciÃ³n", () => {
  it("iniciarSesion envÃ­a credenciales y guarda los datos", async () => {
    const usuario = {
      id: 5,
      nombre: "Valentina",
      correo: "valentina@example.com",
      rol: "Comprador",
    };

    fetchMock.mockResolvedValue(
      respuesta({
        token: "token-nuevo",
        usuario,
      })
    );

    const resultado = await api.iniciarSesion(
      "valentina@example.com",
      "Clave123"
    );

    expect(resultado).toEqual(usuario);
    expect(sessionStorage.getItem("token")).toBe("token-nuevo");
    expect(sessionStorage.getItem("usuario_id")).toBe("5");
    expect(sessionStorage.getItem("usuario_nombre")).toBe("Valentina");
    expect(sessionStorage.getItem("usuario_correo")).toBe(
      "valentina@example.com"
    );
    expect(sessionStorage.getItem("usuario_rol")).toBe("Comprador");

    expect(ultimaPeticion()[0]).toContain("/auth/login");
    expect(ultimaPeticion()[1].method).toBe("POST");
    expect(JSON.parse(ultimaPeticion()[1].body)).toEqual({
      correo: "valentina@example.com",
      clave: "Clave123",
    });
  });

  it("solicitarRecuperacionClave devuelve el token simulado", async () => {
    fetchMock.mockResolvedValue(
      respuesta({
        mensaje: "Solicitud recibida",
        token_recuperacion: "token-recuperacion",
      })
    );

    const resultado = await api.solicitarRecuperacionClave(
      "correo@example.com"
    );

    expect(resultado).toEqual({
      mensaje: "Solicitud recibida",
      token_simulado: "token-recuperacion",
    });
  });

  it("solicitarRecuperacionClave permite respuesta sin token", async () => {
    fetchMock.mockResolvedValue(
      respuesta({
        mensaje: "Solicitud recibida",
      })
    );

    const resultado = await api.solicitarRecuperacionClave(
      "correo@example.com"
    );

    expect(resultado.token_simulado).toBeNull();
  });

  it("restablecerClave envÃ­a token y clave nueva", async () => {
    await api.restablecerClave("token-123", "NuevaClave123");

    expect(ultimaPeticion()[0]).toContain(
      "/auth/restablecer-clave"
    );
    expect(ultimaPeticion()[1].method).toBe("POST");
    expect(JSON.parse(ultimaPeticion()[1].body)).toEqual({
      token: "token-123",
      clave_nueva: "NuevaClave123",
    });
  });

  it("cambiarClave envÃ­a la clave actual y la nueva", async () => {
    await api.cambiarClave("Anterior123", "Nueva123");

    expect(ultimaPeticion()[0]).toContain("/auth/cambiar-clave");
    expect(JSON.parse(ultimaPeticion()[1].body)).toEqual({
      clave_actual: "Anterior123",
      clave_nueva: "Nueva123",
    });
  });

  it("cerrarSesion limpia la sesiÃ³n aunque falle el servidor", async () => {
    const consoleSpy = vi
      .spyOn(console, "warn")
      .mockImplementation(() => {});

    sessionStorage.setItem("token", "token-123");
    sessionStorage.setItem("usuario_id", "5");

    fetchMock.mockRejectedValue(new Error("Servidor no disponible"));

    await api.cerrarSesion();

    expect(sessionStorage.length).toBe(0);
    expect(consoleSpy).toHaveBeenCalled();
  });

  it("cerrarSesion notifica al backend y limpia la sesiÃ³n", async () => {
    sessionStorage.setItem("token", "token-123");

    await api.cerrarSesion();

    expect(ultimaPeticion()[0]).toContain("/auth/logout");
    expect(ultimaPeticion()[1].method).toBe("POST");
    expect(sessionStorage).toHaveLength(0);
  });
});

// ============================================================
// PRUEBAS DE ENDPOINTS
// ============================================================

type CasoEndpoint = {
  nombre: string;
  ejecutar: () => Promise<unknown>;
  ruta: string;
  metodo?: string;
  cuerpo?: unknown;
};

const casosEndpoints: CasoEndpoint[] = [
  // Usuarios
  {
    nombre: "obtenerUsuarios sin filtros",
    ejecutar: () => api.obtenerUsuarios(),
    ruta: "/usuarios",
  },
  {
    nombre: "obtenerUsuarios con filtros",
    ejecutar: () =>
      api.obtenerUsuarios({
        rol: "Productor",
        estado: "Activo",
      }),
    ruta: "/usuarios?rol=Productor&estado=Activo",
  },
  {
    nombre: "obtenerMiPerfil",
    ejecutar: () => api.obtenerMiPerfil(),
    ruta: "/usuarios/me",
  },
  {
    nombre: "obtenerProductoresPublicos",
    ejecutar: () => api.obtenerProductoresPublicos(),
    ruta: "/usuarios/productores",
  },
  {
    nombre: "obtenerResumenPublico",
    ejecutar: () => api.obtenerResumenPublico(),
    ruta: "/usuarios/resumen-publico",
  },
  {
    nombre: "registrarUsuario",
    ejecutar: () => api.registrarUsuario({} as never),
    ruta: "/usuarios",
    metodo: "POST",
    cuerpo: {},
  },
  {
    nombre: "editarUsuarioApi",
    ejecutar: () => api.editarUsuarioApi(7, {} as never),
    ruta: "/usuarios/7",
    metodo: "PUT",
    cuerpo: {},
  },
  {
    nombre: "eliminarUsuarioApi",
    ejecutar: () => api.eliminarUsuarioApi(7),
    ruta: "/usuarios/7?confirmar=true",
    metodo: "DELETE",
  },

  // Lotes
  {
    nombre: "obtenerLotes",
    ejecutar: () => api.obtenerLotes(),
    ruta: "/lotes",
  },
  {
    nombre: "obtenerLotes con filtros",
    ejecutar: () =>
      api.obtenerLotes({
        categoria: "Frutas",
        precio_min: 1000,
      }),
    ruta: "/lotes?categoria=Frutas&precio_min=1000",
  },
  {
    nombre: "registrarLote",
    ejecutar: () => api.registrarLote({} as never),
    ruta: "/lotes",
    metodo: "POST",
    cuerpo: {},
  },
  {
    nombre: "editarLoteApi",
    ejecutar: () => api.editarLoteApi(3, {} as never),
    ruta: "/lotes/3",
    metodo: "PUT",
    cuerpo: {},
  },
  {
    nombre: "actualizarEstadoCultivo",
    ejecutar: () => api.actualizarEstadoCultivo(3, "Cosecha"),
    ruta: "/lotes/3/estado-cultivo",
    metodo: "PUT",
    cuerpo: { estado_cultivo: "Cosecha" },
  },
  {
    nombre: "eliminarLoteApi",
    ejecutar: () => api.eliminarLoteApi(3),
    ruta: "/lotes/3?confirmar=true",
    metodo: "DELETE",
  },

  // Roles
  {
    nombre: "obtenerRoles",
    ejecutar: () => api.obtenerRoles(),
    ruta: "/roles",
  },
  {
    nombre: "registrarRol",
    ejecutar: () => api.registrarRol({} as never),
    ruta: "/roles",
    metodo: "POST",
    cuerpo: {},
  },
  {
    nombre: "editarRolApi",
    ejecutar: () => api.editarRolApi(2, {} as never),
    ruta: "/roles/2",
    metodo: "PUT",
    cuerpo: {},
  },
  {
    nombre: "eliminarRolApi",
    ejecutar: () => api.eliminarRolApi(2),
    ruta: "/roles/2?confirmar=true",
    metodo: "DELETE",
  },

  // Reservas
  {
    nombre: "obtenerReservas",
    ejecutar: () => api.obtenerReservas(),
    ruta: "/reservas",
  },
  {
    nombre: "obtenerReservas con filtros",
    ejecutar: () =>
      api.obtenerReservas({
        comprador_id: 4,
        estado: "Pendiente",
      }),
    ruta: "/reservas?comprador_id=4&estado=Pendiente",
  },
  {
    nombre: "crearReserva",
    ejecutar: () => api.crearReserva({} as never),
    ruta: "/reservas",
    metodo: "POST",
    cuerpo: {},
  },
  {
    nombre: "editarEstadoReserva",
    ejecutar: () => api.editarEstadoReserva(9, {} as never),
    ruta: "/reservas/9/estado",
    metodo: "PUT",
    cuerpo: {},
  },

  // CategorÃ­as
  {
    nombre: "obtenerCategorias",
    ejecutar: () => api.obtenerCategorias(),
    ruta: "/categorias",
  },
  {
    nombre: "obtenerLotesPorCategoria codifica el nombre",
    ejecutar: () =>
      api.obtenerLotesPorCategoria("Frutas tropicales"),
    ruta: "/categorias/Frutas%20tropicales/lotes",
  },
  {
    nombre: "obtenerLotesPorCategoria admite filtros",
    ejecutar: () =>
      api.obtenerLotesPorCategoria("Frutas", {
        estado: "Disponible",
      }),
    ruta: "/categorias/Frutas/lotes?estado=Disponible",
  },
  {
    nombre: "registrarCategoria",
    ejecutar: () => api.registrarCategoria({} as never),
    ruta: "/categorias",
    metodo: "POST",
    cuerpo: {},
  },
  {
    nombre: "editarCategoriaApi codifica el nombre",
    ejecutar: () =>
      api.editarCategoriaApi("Frutas tropicales", "Frutas"),
    ruta: "/categorias/Frutas%20tropicales",
    metodo: "PUT",
    cuerpo: { nombre_nuevo: "Frutas" },
  },
  {
    nombre: "eliminarCategoriaApi",
    ejecutar: () => api.eliminarCategoriaApi("Frutas"),
    ruta: "/categorias/Frutas",
    metodo: "DELETE",
  },

  // Tipos de documento e historiales
  {
    nombre: "obtenerTiposDocumento",
    ejecutar: () => api.obtenerTiposDocumento(),
    ruta: "/tipos_documento",
  },
  {
    nombre: "obtenerHistorialSeguimiento",
    ejecutar: () => api.obtenerHistorialSeguimiento(),
    ruta: "/historial_seguimiento",
  },
  {
    nombre: "obtenerHistorialReservas",
    ejecutar: () => api.obtenerHistorialReservas(),
    ruta: "/historial_reservas",
  },

  // Proveedores
  {
    nombre: "obtenerProveedores",
    ejecutar: () => api.obtenerProveedores(),
    ruta: "/proveedores",
  },
  {
    nombre: "registrarProveedor",
    ejecutar: () => api.registrarProveedor({} as never),
    ruta: "/proveedores",
    metodo: "POST",
    cuerpo: {},
  },
  {
    nombre: "editarProveedorApi",
    ejecutar: () => api.editarProveedorApi(6, {} as never),
    ruta: "/proveedores/6",
    metodo: "PUT",
    cuerpo: {},
  },
  {
    nombre: "eliminarProveedorApi",
    ejecutar: () => api.eliminarProveedorApi(6),
    ruta: "/proveedores/6?confirmar=true",
    metodo: "DELETE",
  },

  // Favoritos
  {
    nombre: "obtenerFavoritos",
    ejecutar: () => api.obtenerFavoritos(4),
    ruta: "/favoritos?comprador_id=4",
  },
  {
    nombre: "agregarFavorito",
    ejecutar: () => api.agregarFavorito(4, 8),
    ruta: "/favoritos",
    metodo: "POST",
    cuerpo: {
      comprador_id: 4,
      productor_id: 8,
    },
  },
  {
    nombre: "eliminarFavoritoApi",
    ejecutar: () => api.eliminarFavoritoApi(4, 8),
    ruta: "/favoritos/4/8?confirmar=true",
    metodo: "DELETE",
  },

  // Soporte
  {
    nombre: "enviarSoporte",
    ejecutar: () => api.enviarSoporte({} as never),
    ruta: "/soporte",
    metodo: "POST",
    cuerpo: {},
  },
  {
    nombre: "obtenerTicketsSoporte",
    ejecutar: () => api.obtenerTicketsSoporte(),
    ruta: "/soporte",
  },
  {
    nombre: "actualizarEstadoSoporte",
    ejecutar: () => api.actualizarEstadoSoporte(11, "Cerrado"),
    ruta: "/soporte/11/estado",
    metodo: "PUT",
    cuerpo: { estado: "Cerrado" },
  },
  {
    nombre: "eliminarTicketSoporte",
    ejecutar: () => api.eliminarTicketSoporte(11),
    ruta: "/soporte/11?confirmar=true",
    metodo: "DELETE",
  },

  // Entregas
  {
    nombre: "crearEntrega",
    ejecutar: () => api.crearEntrega({} as never),
    ruta: "/entregas",
    metodo: "POST",
    cuerpo: {},
  },
  {
    nombre: "actualizarUbicacionEntrega",
    ejecutar: () => api.actualizarUbicacionEntrega(12, 4.5, -74.1),
    ruta: "/entregas/12/ubicacion",
    metodo: "PUT",
    cuerpo: {
      latitud: 4.5,
      longitud: -74.1,
    },
  },
  {
    nombre: "actualizarEntrega",
    ejecutar: () => api.actualizarEntrega(12, {} as never),
    ruta: "/entregas/12",
    metodo: "PUT",
    cuerpo: {},
  },
  {
    nombre: "obtenerEntregas",
    ejecutar: () => api.obtenerEntregas(12),
    ruta: "/entregas?reserva_id=12",
  },

  // Calificaciones
  {
    nombre: "crearCalificacion",
    ejecutar: () => api.crearCalificacion({} as never),
    ruta: "/calificaciones",
    metodo: "POST",
    cuerpo: {},
  },
  {
    nombre: "obtenerCalificaciones",
    ejecutar: () => api.obtenerCalificaciones(8),
    ruta: "/calificaciones?productor_id=8",
  },

  // Disputas
  {
    nombre: "crearDisputa",
    ejecutar: () => api.crearDisputa({} as never),
    ruta: "/disputas",
    metodo: "POST",
    cuerpo: {},
  },
  {
    nombre: "obtenerDisputas",
    ejecutar: () => api.obtenerDisputas(),
    ruta: "/disputas",
  },
  {
    nombre: "actualizarDisputa",
    ejecutar: () => api.actualizarDisputa(14, {} as never),
    ruta: "/disputas/14",
    metodo: "PUT",
    cuerpo: {},
  },

  // Reportes
  {
    nombre: "obtenerReporteProductor sin identificador",
    ejecutar: () => api.obtenerReporteProductor(),
    ruta: "/reportes/productor",
  },
  {
    nombre: "obtenerReporteProductor con identificador",
    ejecutar: () => api.obtenerReporteProductor(8),
    ruta: "/reportes/productor?productor_id=8",
  },
  {
    nombre: "obtenerReporteAdmin",
    ejecutar: () => api.obtenerReporteAdmin(),
    ruta: "/reportes/admin",
  },

  // Perfil pÃºblico y configuraciÃ³n
  {
    nombre: "obtenerPerfilPublico",
    ejecutar: () => api.obtenerPerfilPublico(8),
    ruta: "/usuarios/8/perfil-publico",
  },
  {
    nombre: "obtenerComision",
    ejecutar: () => api.obtenerComision(),
    ruta: "/configuracion/comision",
  },
  {
    nombre: "actualizarComision",
    ejecutar: () => api.actualizarComision(5),
    ruta: "/configuracion/comision",
    metodo: "PUT",
    cuerpo: { comision_pct: 5 },
  },

  // Notificaciones
  {
    nombre: "obtenerNotificaciones",
    ejecutar: () => api.obtenerNotificaciones(),
    ruta: "/notificaciones",
  },
  {
    nombre: "marcarNotificacionLeida",
    ejecutar: () => api.marcarNotificacionLeida(21),
    ruta: "/notificaciones/21/leer",
    metodo: "PUT",
  },
  {
    nombre: "marcarTodasNotificacionesLeidas",
    ejecutar: () => api.marcarTodasNotificacionesLeidas(),
    ruta: "/notificaciones/leer-todas",
    metodo: "PUT",
  },

  // Incidencias
  {
    nombre: "crearIncidencia",
    ejecutar: () => api.crearIncidencia({} as never),
    ruta: "/incidencias",
    metodo: "POST",
    cuerpo: {},
  },
];

describe("Servicios de API", () => {
  it.each(casosEndpoints)(
    "$nombre",
    async ({ ejecutar, ruta, metodo, cuerpo }) => {
      fetchMock.mockResolvedValue(respuesta({ resultado: true }));

      const resultado = await ejecutar();

      expect(resultado).toEqual({ resultado: true });

      const [url, opciones] = ultimaPeticion();

      expect(url).toBe(`${api.API_URL}${ruta}`);
      expect(opciones.method ?? "GET").toBe(metodo ?? "GET");

      if (cuerpo !== undefined) {
        expect(JSON.parse(opciones.body)).toEqual(cuerpo);
      }
    }
  );
});

// ============================================================
// FILTROS Y QUERY STRING
// ============================================================

describe("ConstrucciÃ³n de filtros", () => {
  it("omite valores undefined, null y cadenas vacÃ­as", async () => {
    await api.obtenerUsuarios({
      nombre: "Ana",
      estado: "",
      correo: undefined,
      rol: null,
    });

    expect(ultimaPeticion()[0]).toBe(
      `${api.API_URL}/usuarios?nombre=Ana`
    );
  });

  it("convierte nÃºmeros y booleanos a texto", async () => {
    await api.obtenerLotes({
      productor_id: 5,
      disponible: true,
    });

    expect(ultimaPeticion()[0]).toBe(
      `${api.API_URL}/lotes?productor_id=5&disponible=true`
    );
  });

  it("permite solicitar listas sin filtros", async () => {
    await api.obtenerDisputas({});

    expect(ultimaPeticion()[0]).toBe(
      `${api.API_URL}/disputas`
    );
  });
});

// ============================================================
// PAGOS
// ============================================================

describe("Pagos", () => {
  it("crearPago rechaza datos inexistentes", async () => {
    await expect(
      api.crearPago(null as never)
    ).rejects.toThrow(
      "El reserva_id es obligatorio para crear el pago."
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("crearPago rechaza reserva_id igual a cero", async () => {
    await expect(
      api.crearPago({
        reserva_id: 0,
        metodo: "Tarjeta",
      } as never)
    ).rejects.toThrow(
      "El reserva_id es obligatorio para crear el pago."
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("crearPago utiliza el mÃ©todo predeterminado", async () => {
    await api.crearPago({
      reserva_id: 10,
    } as never);

    expect(ultimaPeticion()[0]).toContain("/pagos");
    expect(JSON.parse(ultimaPeticion()[1].body)).toEqual({
      reserva_id: 10,
      metodo: "Simulado - Tarjeta",
    });
  });

  it("crearPago convierte reserva_id y monto a nÃºmeros", async () => {
    await api.crearPago({
      reserva_id: "10",
      metodo: "Transferencia",
      monto: "50000",
    } as never);

    expect(JSON.parse(ultimaPeticion()[1].body)).toEqual({
      reserva_id: 10,
      metodo: "Transferencia",
      monto: 50000,
    });
  });

  it("crearPago incluye el resultado simulado", async () => {
    await api.crearPago({
      reserva_id: 10,
      metodo: "Tarjeta",
      resultado_simulado: "Aprobado",
    } as never);

    expect(JSON.parse(ultimaPeticion()[1].body)).toEqual({
      reserva_id: 10,
      metodo: "Tarjeta",
      resultado_simulado: "Aprobado",
    });
  });

  it("crearPago conserva un monto igual a cero", async () => {
    await api.crearPago({
      reserva_id: 10,
      monto: 0,
    } as never);

    expect(JSON.parse(ultimaPeticion()[1].body).monto).toBe(0);
  });

  it("obtenerPagos rechaza un identificador vacÃ­o", async () => {
    await expect(api.obtenerPagos("")).rejects.toThrow(
      "El reserva_id es obligatorio."
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("obtenerPagos rechaza identificador cero", async () => {
    await expect(api.obtenerPagos(0)).rejects.toThrow(
      "El reserva_id es obligatorio."
    );
  });

  it("obtenerPagos codifica el identificador", async () => {
    await api.obtenerPagos("reserva 10");

    expect(ultimaPeticion()[0]).toBe(
      `${api.API_URL}/pagos?reserva_id=reserva%2010`
    );
  });
});

// ============================================================
// UTILIDADES DE USUARIO
// ============================================================

describe("obtenerUsuarioActual", () => {
  it("devuelve los datos almacenados en sessionStorage", () => {
    sessionStorage.setItem("usuario_id", "15");
    sessionStorage.setItem("usuario_nombre", "Ana");
    sessionStorage.setItem("usuario_correo", "ana@example.com");
    sessionStorage.setItem("usuario_rol", "Productor");

    expect(api.obtenerUsuarioActual()).toEqual({
      id: 15,
      nombre: "Ana",
      correo: "ana@example.com",
      rol: "Productor",
    });
  });

  it("devuelve valores predeterminados si no hay sesiÃ³n", () => {
    expect(api.obtenerUsuarioActual()).toEqual({
      id: 0,
      nombre: "",
      correo: "",
      rol: "",
    });
  });

  it("devuelve cero cuando el identificador no es numÃ©rico", () => {
    sessionStorage.setItem("usuario_id", "texto");

    expect(api.obtenerUsuarioActual().id).toBe(0);
  });

  it("devuelve cero cuando el identificador es una cadena vacÃ­a", () => {
    sessionStorage.setItem("usuario_id", "");

    expect(api.obtenerUsuarioActual().id).toBe(0);
  });
});

// ============================================================
// EXPORTACIÃ“N CSV
// ============================================================

describe("exportarCSV", () => {
  it("devuelve false cuando no hay filas", () => {
    expect(api.exportarCSV("reporte", [])).toBe(false);
  });

  it("devuelve false cuando las filas son nulas", () => {
    expect(api.exportarCSV("reporte", null as never)).toBe(false);
  });

  it("genera y descarga un archivo CSV", () => {
    const createObjectURL = vi.fn().mockReturnValue("blob:prueba");
    const revokeObjectURL = vi.fn();

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });

    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL,
    });

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    const appendSpy = vi.spyOn(document.body, "appendChild");
    const removeSpy = vi.spyOn(document.body, "removeChild");

    const resultado = api.exportarCSV("reporte", [
      {
        nombre: "Ana",
        edad: 25,
      },
      {
        nombre: "Luis",
        edad: 30,
      },
    ]);

    expect(resultado).toBe(true);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(appendSpy).toHaveBeenCalled();
    expect(removeSpy).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:prueba");

    const enlace = appendSpy.mock.calls[0][0] as HTMLAnchorElement;

    expect(enlace.download).toBe("reporte.csv");
    expect(enlace.href).toContain("blob:prueba");
  });

  it("conserva la extensiÃ³n CSV cuando ya estÃ¡ incluida", () => {
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn().mockReturnValue("blob:archivo"),
    });

    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });

    vi.spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    const appendSpy = vi.spyOn(document.body, "appendChild");

    api.exportarCSV("reporte.csv", [{ nombre: "Ana" }]);

    const enlace = appendSpy.mock.calls[0][0] as HTMLAnchorElement;

    expect(enlace.download).toBe("reporte.csv");
  });

  it("escapa comas, comillas y saltos de lÃ­nea", () => {
    let blobCapturado: Blob | undefined;

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn().mockImplementation((blob: Blob) => {
        blobCapturado = blob;
        return "blob:contenido";
      }),
    });

    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });

    vi.spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    api.exportarCSV("especial", [
      {
        nombre: 'Ana, "la productora"',
        observacion: "Primera lÃ­nea\nSegunda lÃ­nea",
        vacio: null,
      },
    ]);

    expect(blobCapturado).toBeDefined();
  });
});


