/** Da un archivo a la persona: el menú de compartir del móvil o, si no lo admite, una descarga. False si lo cancela. */
export async function entregar(
  contenido: string | Uint8Array<ArrayBuffer>,
  nombre: string,
  tipo: string,
): Promise<boolean> {
  const archivo = new File([contenido], nombre, { type: tipo });
  if (navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo] });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
      // Si el móvil no deja compartirlo, se descarga
    }
  }
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
