-- Las sesiones pueden ser de una película o de una serie de TMDB.
-- tmdb_id solo es único dentro de cada tipo (movie/tv), así que el tipo es
-- necesario para volver a consultar la ficha. En series, "director" guarda
-- los creadores.
alter table puchecine.sesiones
  add column tipo_contenido text not null default 'pelicula'
    check (tipo_contenido in ('pelicula', 'serie'));

comment on column puchecine.sesiones.tipo_contenido is
  'pelicula (TMDB movie) o serie (TMDB tv). En series, director contiene los creadores.';
