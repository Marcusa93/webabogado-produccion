import { Fragment } from 'react';
import { useInView } from '@/hooks/useInView';

interface StaggeredTitleProps {
    text: string;
    className?: string;
    wordClassName?: string;
    highlightWords?: string[]; // Words to highlight in accent color
    /** Nivel del título: 'h1' cuando es el título principal de la página (uno solo por página). */
    as?: 'h1' | 'h2' | 'h3';
    /**
     * false: se ve desde el primer momento, sin la entrada palabra por palabra. Para títulos de arriba de todo: en un
     * celular lento la animación espera a que cargue el JavaScript y el título queda en blanco un par de segundos.
     */
    animar?: boolean;
}

export default function StaggeredTitle({ text, className = "", wordClassName = "", highlightWords = [], as: Heading = 'h2', animar = true }: StaggeredTitleProps) {
    const { ref, isInView: enVista } = useInView<HTMLHeadingElement>({ threshold: 0.2 });
    const isInView = enVista || !animar;

    return (
        <Heading ref={ref} className={`flex flex-wrap gap-x-3 justify-center md:justify-start ${className}`}>
            {text.split(" ").map((word, i) => {
                // Check if word should be highlighted (stripped of punctuation for check)
                const cleanWord = word.replace(/[,.]/g, '');
                const isHighlighted = highlightWords.includes(cleanWord);

                return (
                    <Fragment key={i}>
                        {/* Espacio real entre palabras para buscadores y lectores de pantalla;
                            dentro del flex no se dibuja (la separación la da gap-x-3). */}
                        {i > 0 && ' '}
                        <span
                            className={`inline-block transition-all duration-700 ${isInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
                            style={{ transitionDelay: `${100 + (i * 50)}ms` }}
                        >
                            {isHighlighted ? (
                                <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-blue-400">{word}</span>
                            ) : (
                                <span className={wordClassName}>{word}</span>
                            )}
                        </span>
                    </Fragment>
                );
            })}
        </Heading>
    );
}
