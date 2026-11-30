import type { ReactNode } from 'react';

// Markdown mínimo de las notas de MR System: "## " subtítulos, "### " sub-subtítulos,
// listas con "- " o "1. ", **negrita** y párrafos separados por una línea en blanco.
// Arma elementos de React (nunca HTML crudo): el texto siempre queda escapado.

function enLinea(texto: string): ReactNode[] {
  const partes = texto.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return partes.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p));
}

export function MarkdownSimple({ texto }: { texto: string }) {
  const bloques = texto.replace(/\r\n/g, '\n').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      {bloques.map((bloque, i) => {
        if (bloque.startsWith('### ')) {
          return (
            <h3 key={i} className="text-lg md:text-xl font-black text-foreground font-montserrat mt-4">
              {enLinea(bloque.slice(4))}
            </h3>
          );
        }
        if (bloque.startsWith('## ')) {
          return (
            <h2 key={i} className="text-xl md:text-2xl font-black text-foreground font-montserrat mt-6">
              {enLinea(bloque.slice(3))}
            </h2>
          );
        }
        const lineas = bloque.split('\n');
        if (lineas.every((l) => /^\s*[-*] /.test(l))) {
          return (
            <ul key={i} className="list-disc pl-6 space-y-1.5 text-foreground/80 leading-relaxed text-base md:text-lg">
              {lineas.map((l, j) => (
                <li key={j}>{enLinea(l.replace(/^\s*[-*] /, ''))}</li>
              ))}
            </ul>
          );
        }
        if (lineas.every((l) => /^\s*\d+[.)] /.test(l))) {
          return (
            <ol key={i} className="list-decimal pl-6 space-y-1.5 text-foreground/80 leading-relaxed text-base md:text-lg">
              {lineas.map((l, j) => (
                <li key={j}>{enLinea(l.replace(/^\s*\d+[.)] /, ''))}</li>
              ))}
            </ol>
          );
        }
        return (
          <p key={i} className="text-foreground/80 leading-relaxed text-base md:text-lg">
            {enLinea(lineas.join(' '))}
          </p>
        );
      })}
    </>
  );
}
