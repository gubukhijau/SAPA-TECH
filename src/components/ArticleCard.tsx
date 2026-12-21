import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { ASSETS, formatDate } from '../lib/utils';
import type { Article } from '../types/models';
import { SafeImage } from './SafeImage';

const CATEGORY_COLORS = [
  'bg-[#A6EE9D] text-[#14141A]',
  'bg-[#F7CE38] text-[#14141A]',
  'bg-[#27B0DF] text-[#14141A]',
  'bg-[#C7B9EE] text-[#14141A]',
  'bg-[#F46024] text-white',
];

function pickCategoryColor(name?: string): string {
  if (!name) return CATEGORY_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash + name.charCodeAt(i)) % CATEGORY_COLORS.length;
  }
  return CATEGORY_COLORS[hash];
}

export function ArticleCard({
  article,
  onDarkBand = false,
}: {
  article: Article;
  onDarkBand?: boolean;
}) {
  const badgeColor = pickCategoryColor(article.categoryName);

  return (
    <article
      className={`nb-card flex flex-col h-full overflow-hidden min-w-0 ${
        onDarkBand ? 'bg-[#FFFDF8]' : 'bg-[#FFFDF8]'
      }`}
    >
      <Link
        to={`/tutorials/${article.slug}`}
        className="block border-b-2 border-[#14141A] bg-[#F5F0E6] overflow-hidden shrink-0"
      >
        <SafeImage
          src={article.featuredImage || ASSETS.hero}
          alt={article.featuredImageAlt || article.title}
          className="w-full aspect-[4/3] object-cover transition-transform duration-300 hover:scale-[1.04]"
        />
      </Link>

      <div className="p-2.5 sm:p-4 flex flex-col flex-1 min-w-0 gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
          <span
            className={`inline-block max-w-full truncate px-2 py-0.5 text-[10px] sm:text-[11px] font-bold border border-[#14141A] rounded-md ${badgeColor}`}
          >
            {article.categoryName || 'Tutorial'}
          </span>
        </div>

        <h3 className="font-display text-[13px] sm:text-[15px] lg:text-[16px] font-extrabold leading-snug text-[#14141A] line-clamp-2 sm:line-clamp-3">
          <Link
            to={`/tutorials/${article.slug}`}
            className="hover:text-[#4356D6] transition-colors"
          >
            {article.title}
          </Link>
        </h3>

        <p className="text-[11px] sm:text-xs text-[#52525B] leading-relaxed line-clamp-2 flex-1">
          {article.excerpt}
        </p>

        <div className="pt-2 border-t border-dashed border-[#14141A]/25 space-y-2 mt-auto">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] sm:text-[11px] text-[#52525B] min-w-0">
            <span className="font-semibold text-[#14141A] truncate max-w-[110px] sm:max-w-[140px]">
              {article.authorName}
            </span>
            {article.publishedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums whitespace-nowrap">
                  {formatDate(article.publishedAt)}
                </span>
              </>
            )}
          </div>

          <Link
            to={`/tutorials/${article.slug}`}
            className="inline-flex items-center justify-center gap-1 w-full sm:w-auto px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold bg-[#27B0DF] text-[#14141A] border-[1.5px] border-[#14141A] rounded-lg shadow-[2px_2px_0_#14141A] hover:bg-[#1fa0cd] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all whitespace-nowrap"
          >
            Baca Selengkapnya
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
          </Link>
        </div>
      </div>
    </article>
  );
}
