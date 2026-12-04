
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

// Prueba de regresión: cerrar sesión desde cualquier opción
// del menú y entrar con otra cuenta.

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

const TIEMPO_ESPERA = 15000;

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

async function esperar(
  utils: RenderResult,
  selector: string
) {
  await waitFor(
    () => {
      const elemento =
        utils.container.querySelector(selector);

      expect(elemento).not.toBeNull();
    },
    {
      timeout: TIEMPO_ESPERA,
      interval: 100,
    }
  );
}

async function esperarPanel(utils: RenderResult) {
  await esperar(utils, ".app-dashboard");
  await esperar(utils, "aside.sidebar");
  await esperar(utils, "aside.sidebar a[href]");
}

async function entrar(
  utils: RenderResult,
  usuario: Usuario
) {
  await esperar(utils, "#campo-correo");
  await esperar(utils, "#campo-clave");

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
    {
      timeout: TIEMPO_ESPERA,
      interval: 100,
    }
  );

  // La ruta puede cambiar antes de que termine de cargar
  // el componente lazy del panel.
  await esperarPanel(utils);
}

async function salir(utils: RenderResult) {
  await esperar(utils, "nav#nav-principal");

  await waitFor(
    () => {
      const boton = utils.container.querySelector(
        "nav#nav-principal button.btn-salir"
      );

      expect(boton).not.toBeNull();
    },
    {
      timeout: TIEMPO_ESPERA,
    }
  );

  const botonSalir = utils.container.querySelector(
    "nav#nav-principal button.btn-salir"
  );

  fireEvent.click(botonSalir as HTMLButtonElement);

  await waitFor(
    () => {
      expect(window.location.pathname).toBe("/login");
    },
    {
      timeout: TIEMPO_ESPERA,
    }
  );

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
          let utils = render(<App />);

          // Iniciar sesión con la primera cuenta.
          await entrar(utils, A);

          // Obtener los enlaces reales del sidebar.
          const enlacesMenu = Array.from(
            utils.container.querySelectorAll(
              "aside.sidebar a[href]"
            )
          );

          const hrefs = [
            ...new Set([
              ...enlacesMenu.map(
                (enlace) => enlace.getAttribute("href")
              ),
              "/notificaciones",
            ]),
          ].filter(
            (href): href is string =>
              href !== null
          );

          expect(hrefs.length).toBeGreaterThan(4);

          cleanup();

          const fallos: string[] = [];

          // Probar cada opción del menú con cada cuenta.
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

              try {
                // 1. Iniciar sesión con la cuenta A.
                await entrar(utils, A);

                // 2. Esperar el enlace correspondiente.
                await esperar(
                  utils,
                  `aside.sidebar a[href="${href}"]`
                ).catch(async () => {
                  if (href === "/notificaciones") {
                    await esperar(
                      utils,
                      'nav#nav-principal a[href="/notificaciones"]'
                    );
                    return;
                  }

                  throw new Error(
                    `No se encontró el enlace ${href}`
                  );
                });

                const enlace =
                  utils.container.querySelector(
                    `a[href="${href}"]`
                  );

                expect(enlace).not.toBeNull();

                // 3. Navegar a la opción.
                fireEvent.click(enlace as HTMLAnchorElement);

                await waitFor(
                  () => {
                    expect(
                      window.location.pathname
                    ).toBe(href);
                  },
                  {
                    timeout: TIEMPO_ESPERA,
                  }
                );

                // Esperar a que termine la carga de la ruta.
                await esperarPanel(utils);

                // 4. Cerrar sesión.
                await salir(utils);

                // 5. Iniciar sesión con la cuenta B.
                await entrar(utils, B);

                // 6. Comprobar el panel correspondiente.
                expect(
                  window.location.pathname
                ).toBe(PANEL[B.rol]);
              } catch (error) {
                fallos.push(
                  `${A.rol} en ${href} -> ${claveB}: ${
                    error instanceof Error
                      ? error.message
                      : String(error)
                  }. Ruta actual: ${window.location.pathname}`
                );
              } finally {
                cleanup();
              }
            }
          }

          expect(fallos).toEqual([]);
        },
        120000
      );
    }
  }
);
