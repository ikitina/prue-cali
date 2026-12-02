import { useEffect, useId } from "react";
import type { ReactNode } from "react";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  maxWidth?: string;
}

export default function Modal({ isOpen, onClose, title, children, maxWidth = "540px" }: ModalProps) {
  const tituloId = useId();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    // role="presentation": el fondo es solo decorativo, no es un control.
    // El cierre por teclado ya está cubierto con la tecla Escape (useEffect)
    // y con el botón "×", así que el clic en el fondo es solo un atajo para ratón.
    <div
      className="fondo-modal abierto"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="caja-modal"
        style={{ maxWidth }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
      >
        <div className="cabecera-modal">
          <h3 id={tituloId}>{title}</h3>
          <button type="button" className="btn-cerrar-modal" onClick={onClose} aria-label="Cerrar">
            &times;
          </button>
        </div>
        <div className="cuerpo-modal">{children}</div>
      </div>
    </div>
  );
}
