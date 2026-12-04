import { describe, it, expect } from "vitest";
import { mensajeError } from "../src/utils/errores";

describe("mensajeError", () => {
  it("devuelve el mensaje de una instancia Error", () => {
    const error = new Error("Error de conexión");

    expect(mensajeError(error)).toBe("Error de conexión");
  });

  it("devuelve el mensaje de un error personalizado", () => {
    const error = new TypeError("Tipo de dato incorrecto");

    expect(mensajeError(error)).toBe("Tipo de dato incorrecto");
  });

  it("devuelve el texto cuando recibe un string", () => {
    expect(mensajeError("No se pudo guardar")).toBe("No se pudo guardar");
  });

  it("devuelve el mensaje predeterminado cuando recibe un string vacío", () => {
    expect(mensajeError("")).toBe("Ocurrió un error inesperado.");
  });

  it("devuelve el mensaje predeterminado cuando recibe null", () => {
    expect(mensajeError(null)).toBe("Ocurrió un error inesperado.");
  });

  it("devuelve el mensaje predeterminado cuando recibe undefined", () => {
    expect(mensajeError(undefined)).toBe("Ocurrió un error inesperado.");
  });

  it("devuelve el mensaje predeterminado cuando recibe un número", () => {
    expect(mensajeError(404)).toBe("Ocurrió un error inesperado.");
  });

  it("devuelve el mensaje predeterminado cuando recibe un objeto", () => {
    expect(mensajeError({ mensaje: "Error interno" })).toBe(
      "Ocurrió un error inesperado."
    );
  });

  it("permite utilizar un mensaje predeterminado personalizado", () => {
    expect(mensajeError(null, "No fue posible completar la operación")).toBe(
      "No fue posible completar la operación"
    );
  });

  it("utiliza el mensaje personalizado cuando recibe un string vacío", () => {
    expect(mensajeError("", "Error al procesar la solicitud")).toBe(
      "Error al procesar la solicitud"
    );
  });

  it("utiliza el mensaje personalizado cuando recibe un Error sin mensaje", () => {
    expect(mensajeError(new Error(""), "Error personalizado")).toBe(
      "Error personalizado"
    );
  });

  it("devuelve el mensaje original aunque se proporcione uno predeterminado", () => {
    expect(
      mensajeError(new Error("Error original"), "Mensaje alternativo")
    ).toBe("Error original");
  });
});
