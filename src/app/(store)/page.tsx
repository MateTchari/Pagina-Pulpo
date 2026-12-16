import Link from "next/link";
import { ArrowUpRight, ArrowDown } from "lucide-react";
import { storeProducts } from "@/lib/store-data";
import { settings } from "@/lib/services";
import { ProductCard } from "@/components/product-card";
import { Empty } from "@/components/ui";
import { Brand } from "@/components/brand";
export default async function Home() {
  const s = await settings();
  const products = await storeProducts({}, true);
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">
            <span className="dot" /> VESTIDOS CON SU PALABRA.
          </span>
          <h1>
            Otra forma
            <br />
            de llevar
            <br />
            <em>el mensaje.</em>
          </h1>
          <p>
            Diseños que expresan nuestra identidad en Él.
          </p>
          <Link className="button" href="/tienda">
            Explorar la colección <ArrowUpRight size={20} />
          </Link>
          <a
            className="hero-caption"
            href="#coleccion"
            aria-label="Bajar a los productos destacados"
          >
            <span>DISEÑOS CON IDENTIDAD</span>
            <ArrowDown size={17} />
            <span>PARA TODOS LOS DÍAS</span>
          </a>
        </div>
        <div
          className="hero-art hero-photo-panel"
          aria-label="Colección SANTOS"
        >
          <span className="art-index">SANTOS / ESTUDIO</span>
          <img
            className="santos-hero-photo"
            src={s.heroImageUrl || "/brand/santos-portada.jpg"}
            alt={s.heroImageUrl ? "Fotografía de la colección SANTOS" : "Remera negra Nación Santa, remera blanca Sacrificio Vivo y Santo y bolsa SANTOS sobre fondo beige"}
          />
        </div>
      </section>
      <div className="ticker">
        <div className="ticker-track">
          {[false, true].map(duplicate => (
            <div className="ticker-group" aria-hidden={duplicate || undefined} key={String(duplicate)}>
              {["DISEÑOS PROPIOS", "EXPRESÁ TU ESTILO", "ENCONTRÁ TU FAVORITA", "HECHO PARA VOS"].map(text => (
                <span className="ticker-item" key={text}><span>{text}</span><Brand mark light /></span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <section className="section" id="coleccion">
        <div className="section-heading">
          <div>
            <span className="eyebrow">LA SELECCIÓN DEL ESTUDIO</span>
            <h2>Tus próximos favoritos.</h2>
          </div>
          <Link href="/tienda">
            Ver toda la colección <ArrowUpRight size={18} />
          </Link>
        </div>
        {products.length ? (
          <div className="product-grid">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} currency={s.currency} />
            ))}
          </div>
        ) : (
          <Empty title="La colección está en camino">
            Pronto vas a encontrar nuestros diseños acá.
          </Empty>
        )}
      </section>
      <section id="nosotros" className="about">
        <span className="eyebrow">MÁS QUE UNA REMERA</span>
        <h2>
          Lo que llevás puesto
          <br />
          también cuenta <em>de su Amor.</em>
        </h2>
        <p>{s.description}</p>
        <div className="brand-story">
          <p>SANTOS nace de entender que no tenemos que ser perfectos ni sin mancha, sino estar dedicados a Dios.</p>
          <p>Somos una marca de indumentaria y merchandising cristiano creada para que cada diseño sea una herramienta que hable del amor de Dios antes de que digamos una palabra.</p>
        </div>
      </section>
    </>
  );
}
