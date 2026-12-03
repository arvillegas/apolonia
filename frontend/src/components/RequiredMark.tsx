/**
 * Símbolo de asterisco rojo para indicar campos obligatorios en todos los formularios.
 */
export function RequiredMark({ className = '' }: { className?: string }) {
  return (
    <span className={`text-red-500 font-bold ml-0.5 ${className}`} aria-hidden="true">
      *
    </span>
  );
}
