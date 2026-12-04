import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import Badge from "../src/components/common/Badge";

describe("Badge", () => {
  it("renderiza el contenido correctamente", () => {
    render(<Badge>Activo</Badge>);
    expect(screen.getByText("Activo")).not.toBeNull();
  });

  it("aplica la clase verde para estados exitosos", () => {
    const estados = [
      "Activo", "Completada", "Pagada", "Confirmada",
      "Resuelto", "Disponible", "Aprobado", "Entregada",
      "Calificada",
    ];

    estados.forEach((estado) => {
      const { container, unmount } = render(<Badge>{estado}</Badge>);
      expect(container.querySelector("span")?.classList.contains("badge-verde")).toBe(true);
      unmount();
    });
  });

  it("aplica la clase roja para estados negativos", () => {
    ["Inactivo", "Cancelada", "Rechazado"].forEach((estado) => {
      const { container, unmount } = render(<Badge>{estado}</Badge>);
      expect(container.querySelector("span")?.classList.contains("badge-rojo")).toBe(true);
      unmount();
    });
  });

  it("aplica la clase amarilla para estados pendientes", () => {
    ["Pendiente", "En proceso"].forEach((estado) => {
      const { container, unmount } = render(<Badge>{estado}</Badge>);
      expect(container.querySelector("span")?.classList.contains("badge-amarillo")).toBe(true);
      unmount();
    });
  });

  it("aplica la clase azul para estados en camino o tránsito", () => {
    ["En camino", "En tránsito"].forEach((estado) => {
      const { container, unmount } = render(<Badge>{estado}</Badge>);
      expect(container.querySelector("span")?.classList.contains("badge-azul")).toBe(true);
      unmount();
    });
  });

  it("usa la variante personalizada", () => {
    const { container } = render(<Badge variant="especial">Otro estado</Badge>);
    expect(container.querySelector("span")?.classList.contains("badge-especial")).toBe(true);
  });

  it("usa solamente la clase base con la variante predeterminada", () => {
    const { container } = render(<Badge>Otro estado</Badge>);
    const elemento = container.querySelector("span");
    expect(elemento?.classList.contains("badge")).toBe(true);
    expect(elemento?.classList.contains("badge-default")).toBe(false);
  });

  it("permite representar contenido React que no sea texto", () => {
    render(<Badge><strong>Contenido especial</strong></Badge>);
    expect(screen.getByText("Contenido especial")).not.toBeNull();
  });

  it("prioriza el estado reconocido sobre la variante personalizada", () => {
    const { container } = render(<Badge variant="especial">Activo</Badge>);
    const elemento = container.querySelector("span");
    expect(elemento?.classList.contains("badge-verde")).toBe(true);
    expect(elemento?.classList.contains("badge-especial")).toBe(false);
  });
});
