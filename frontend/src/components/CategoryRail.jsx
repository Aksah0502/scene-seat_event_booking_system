import { CategoryIcon } from './Icons.jsx';

const palette = ['rose', 'peach', 'cream', 'pink', 'sage'];

export default function CategoryRail({ categories, onSelectCategory }) {
  return (
    <section className="category-section" aria-labelledby="category-title">
      <div className="section-heading"><h2 id="category-title">Browse by category</h2><span className="heading-note">Find your kind of night</span></div>
      {categories.length ? (
        <div className="category-rail">
          {categories.map((category, index) => (
            <button type="button" className={`category-tile category-${palette[index % palette.length]}`} onClick={() => onSelectCategory(category.name)} key={category.name} aria-label={`Show ${category.count} ${category.name} events`}>
              <span className="category-icon"><CategoryIcon category={category.name}/></span>
              <span className="category-copy"><strong>{category.name}</strong><small>{category.count} {category.count === 1 ? 'event' : 'events'}</small></span>
              <span className="category-chevron" aria-hidden="true">›</span>
            </button>
          ))}
        </div>
      ) : <p className="category-empty">Event categories will appear here when available.</p>}
    </section>
  );
}
