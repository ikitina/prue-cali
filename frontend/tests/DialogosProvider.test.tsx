import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { useDialogos } from "../src/context/dialogosContexto";
import { DialogosProvider } from "../src/context/DialogosProvider";

function Consumidor() {
  const { confirmar, avisar } = useDialogos();

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          void confirmar("¿Deseas continuar?");
        }}
      >
        Abrir confirmación
      </button>

      <button
        type="button"
        onClick={() => {
          void confirmar("¿Deseas eliminar el lote?", {
            titulo: "Eliminar lote",
            textoConfirmar: "Sí, eliminar",
            textoCancelar: "No eliminar",
          });
        }}
      >
        Abrir confirmación personalizada
      </button>

      <button
        type="button"
        onClick={() => {
          void avisar("La operación terminó correctamente");
        }}
      >
        Abrir aviso
      </button>

      <button
        type="button"
        onClick={() => {
          void avisar("No se pudo guardar la información", "Error");
        }}
      >
        Abrir aviso personalizado
      </button>
    </div>
  );
}

function renderProveedor() {
  return render(
    <DialogosProvider>
      <Consumidor />
    </DialogosProvider>
  );
}

describe("DialogosProvider", () => {
  beforeEach(() => {
    cleanup();
  });

  it("muestra una confirmación con los textos predeterminados", async () => {
    renderProveedor();

    fireEvent.click(screen.getByText("Abrir confirmación"));

    expect(await screen.findByText("Confirmar acción")).not.toBeNull();
    expect(screen.getByText("¿Deseas continuar?")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Aceptar" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Cancelar" })).not.toBeNull();
  });

  it("muestra una confirmación con opciones personalizadas", async () => {
    renderProveedor();

    fireEvent.click(screen.getByText("Abrir confirmación personalizada"));

    expect(await screen.findByText("Eliminar lote")).not.toBeNull();
    expect(screen.getByText("¿Deseas eliminar el lote?")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Sí, eliminar" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "No eliminar" })).not.toBeNull();
  });

  it("resuelve true cuando se acepta una confirmación", async () => {
    const resultado = vi.fn();

    function ConsumidorResultado() {
      const { confirmar } = useDialogos();

      return (
        <button
          type="button"
          onClick={async () => {
            const respuesta = await confirmar("¿Continuar?");
            resultado(respuesta);
          }}
        >
          Confirmar
        </button>
      );
    }

    render(
      <DialogosProvider>
        <ConsumidorResultado />
      </DialogosProvider>
    );

    fireEvent.click(screen.getByText("Confirmar"));
    fireEvent.click(await screen.findByRole("button", { name: "Aceptar" }));

    await waitFor(() => {
      expect(resultado).toHaveBeenCalledWith(true);
    });
  });

  it("resuelve false cuando se cancela una confirmación", async () => {
    const resultado = vi.fn();

    function ConsumidorResultado() {
      const { confirmar } = useDialogos();

      return (
        <button
          type="button"
          onClick={async () => {
            const respuesta = await confirmar("¿Continuar?");
            resultado(respuesta);
          }}
        >
          Confirmar
        </button>
      );
    }

    render(
      <DialogosProvider>
        <ConsumidorResultado />
      </DialogosProvider>
    );

    fireEvent.click(screen.getByText("Confirmar"));
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));

    await waitFor(() => {
      expect(resultado).toHaveBeenCalledWith(false);
    });
  });

  it("resuelve false cuando se cierra el modal", async () => {
    const resultado = vi.fn();

    function ConsumidorResultado() {
      const { confirmar } = useDialogos();

      return (
        <button
          type="button"
          onClick={async () => {
            const respuesta = await confirmar("¿Continuar?");
            resultado(respuesta);
          }}
        >
          Confirmar
        </button>
      );
    }

    render(
      <DialogosProvider>
        <ConsumidorResultado />
      </DialogosProvider>
    );

    fireEvent.click(screen.getByText("Confirmar"));

    const modal = await screen.findByText("¿Continuar?");
    expect(modal).not.toBeNull();

    const botones = screen.getAllByRole("button");
    const cerrar = botones.find(
      (boton) =>
        boton.getAttribute("aria-label")?.toLowerCase().includes("cerrar") ||
        boton.getAttribute("title")?.toLowerCase().includes("cerrar")
    );

    if (cerrar) {
      fireEvent.click(cerrar);
    } else {
      fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    }

    await waitFor(() => {
      expect(resultado).toHaveBeenCalledWith(false);
    });
  });

  it("muestra un aviso con título predeterminado", async () => {
    renderProveedor();

    fireEvent.click(screen.getByText("Abrir aviso"));

    expect(await screen.findByText("Aviso")).not.toBeNull();
    expect(screen.getByText("La operación terminó correctamente")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Entendido" })).not.toBeNull();
  });

  it("muestra un aviso con título personalizado", async () => {
    renderProveedor();

    fireEvent.click(screen.getByText("Abrir aviso personalizado"));

    expect(await screen.findByText("Error")).not.toBeNull();
    expect(screen.getByText("No se pudo guardar la información")).not.toBeNull();
  });

  it("resuelve el aviso al pulsar Entendido", async () => {
    const resultado = vi.fn();

    function ConsumidorAviso() {
      const { avisar } = useDialogos();

      return (
        <button
          type="button"
          onClick={async () => {
            await avisar("Aviso de prueba");
            resultado();
          }}
        >
          Mostrar aviso
        </button>
      );
    }

    render(
      <DialogosProvider>
        <ConsumidorAviso />
      </DialogosProvider>
    );

    fireEvent.click(screen.getByText("Mostrar aviso"));
    fireEvent.click(await screen.findByRole("button", { name: "Entendido" }));

    await waitFor(() => {
      expect(resultado).toHaveBeenCalledTimes(1);
    });
  });

  it("lanza un error si useDialogos se utiliza fuera del proveedor", () => {
    function ConsumidorSinProveedor() {
      useDialogos();
      return <div>Contenido</div>;
    }

    expect(() => render(<ConsumidorSinProveedor />)).toThrow(
      "useDialogos debe utilizarse dentro de un DialogosProvider"
    );
  });
});
