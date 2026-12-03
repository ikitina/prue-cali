
import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from "vitest";

import {
  render,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";

import type { RenderResult } from "@testing-library/react";

import App from "../src/App.tsx";

// Prueba de regresión: al cerrar sesión desde cualquier opción
// del menú y entrar con otra cuenta, debe llegar al panel correcto.

const USUARIOS = {
  admin: {
    id: 1,
    nombre: "Admin",
    correo: "admin@t.com",
    rol: "Administrador",
  },
  admin2: {
    id: 4,
    nombre: "Admin2",
    correo: "admin2@t.com",
    rol: "Administrador",
  },
  prod: {
    id: 2,
    nombre: "Prod",
    correo: "prod@t.com",
    rol: "Productor",
  },
  comp: {
    id: 3,
    nombre: "Comp",
    correo: "comp@t.com",
    rol: "Comprador",
  },
  comp2: {
    id: 5,
    nombre: "Comp2",
    correo: "comp2@t.com",
    rol: "Comprador",
  },
};

const PANEL: Record<string, string> = {
  Administrador: "/admin",
  Productor: "/productor",
  Comprador: "/comprador",
};

type Usuario = (typeof USUARIOS)[keyof typeof USUARIOS];

beforeEach(() => {
  sessionStorage.clear();

  vi.stubGlobal("scrollTo", () => {});

  vi.stubGlobal(
    "fetch",
    async (url: string, opts: { body?: string } = {}) => {
      const ruta = String(url).replace(
        "http://127.0.0.1:8000",
        ""
      );

      const json = (data: unknown) => ({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data,
        }),
      });

      if (ruta === "/auth/login") {
        const { correo } = JSON.parse(opts.body ?? "{}");

        const usuario = Object.values(USUARIOS).find(
          (u) => u.correo === correo
        );

        return json({
          token: "tok-" + correo,
          usuario,
        });
      }

      return json([]);
    }
  );

  window.history.pushState({}, "", "/login");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const esperar = (utils: RenderResult, selector: string) =>
  waitFor(() => {
    expect(
      utils.container.querySelector(selector)
    ).not.toBeNull();
  });

async function entrar(
  utils: RenderResult,
  usuario: Usuario
) {
  await esperar(utils, "#campo-correo");

  fireEvent.change(
    utils.container.querySelector("#campo-correo") as Element,
    {
      target: {
        value: usuario.correo,
      },
    }
  );

  fireEvent.change(
    utils.container.querySelector("#campo-clave") as Element,
    {
      target: {
        value: "Clave1234!",
      },
    }
  );

  fireEvent.click(utils.getByText("Ingresar"));

  await waitFor(
    () => {
      expect(window.location.pathname).toBe(
        PANEL[usuario.rol]
      );
    },
    { timeout: 10000 }
  );
}

async function salir(utils: RenderResult) {
  const botonesSalir = await utils.findAllByRole(
    "button",
    {
      name: /Cerrar Sesión/i,
    }
  );

  // La aplicación puede mostrar el botón en más de una zona.
  // Se utiliza el primero disponible de la barra de navegación.
  fireEvent.click(botonesSalir[0]);

  await waitFor(() => {
    expect(window.location.pathname).toBe("/login");
  });

  await esperar(utils, "#campo-correo");
}

describe(
  "Cerrar sesión desde cualquier opción del menú y entrar con otra cuenta",
  () => {
    for (const A of [
      USUARIOS.admin,
      USUARIOS.prod,
      USUARIOS.comp,
    ]) {
      it(
        `desde ${A.rol}: todas las opciones del menú`,
        async () => {
          // 1. Obtener las opciones disponibles del menú lateral.
          let utils = render(<App />);

          await entrar(utils, A);

          await esperar(utils, "aside a[href]");

          const hrefs = [
            ...new Set([
              ...Array.from(
                utils.container.querySelectorAll(
                  "aside a[href]"
                )
              ).map((a) => a.getAttribute("href")),

              "/notificaciones",
            ]),
          ].filter(
            (href): href is string => href !== null
          );

          expect(hrefs.length).toBeGreaterThan(4);
cleanup();

          const fallos: string[] = [];

          // 2. Probar cada opción del menú con cada cuenta.
          for (const href of hrefs) {
            for (const [claveB, B] of Object.entries(
              USUARIOS
            )) {
              sessionStorage.clear();

              window.history.pushState(
                {},
                "",
                "/login"
              );

              utils = render(<App />);

              // Iniciar sesión con la primera cuenta.
              await entrar(utils, A);

              // Navegar a la opción seleccionada.
              await esperar(
                utils,
                `a[href="${href}"]`
              );

              const enlace = utils.container.querySelector(
                `a[href="${href}"]`
              );

              expect(enlace).not.toBeNull();

              fireEvent.click(enlace as Element);

              await waitFor(() => {
                expect(
                  window.location.pathname
                ).toBe(href);
              });

              // Cerrar sesión.
              await salir(utils);

              // Iniciar sesión con una cuenta diferente.
              try {
                await entrar(utils, B);
              } catch {
                fallos.push(
                  `${A.rol} en ${href} -> ${claveB}: ` +
                  `no pudo iniciar sesión. Ruta: ` +
                  window.location.pathname
                );
              }

              // Comprobar que llegó al panel correspondiente.
              const destino = window.location.pathname;

              if (destino !== PANEL[B.rol]) {
                fallos.push(
                  `${A.rol} en ${href} -> ${claveB}: ` +
                  `terminó en ${destino}, ` +
                  `esperado ${PANEL[B.rol]}`
                );
              }

              cleanup();
            }
          }

          expect(fallos).toEqual([]);
        },
        120000
      );
    }
  }
);
