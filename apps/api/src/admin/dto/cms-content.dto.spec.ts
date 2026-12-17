import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CmsContentMutationDto } from './cms-content.dto';

const validate = (payload: Record<string, unknown>) =>
  validateSync(plainToInstance(CmsContentMutationDto, payload), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

describe('CmsContentMutationDto', () => {
  it('accepts the source-shaped news fields and transforms numeric flags', () => {
    const errors = validate({
      title: 'Oahu market brief',
      slug: 'oahu-market-brief',
      cat_id: 'news-category-id',
      news_dtl: 'A complete market story.',
      status: '1',
      is_external: '1',
      external_url: 'https://example.com/story',
      on_headline: '1',
      is_seo: '1',
      og_title: 'Oahu market brief',
      canonical: 'https://example.com/news/oahu-market-brief',
    });

    expect(errors).toHaveLength(0);
  });

  it('rejects unsafe media, malformed slugs, and invalid status values', () => {
    const errors = validate({
      title: 'Unsafe CMS record',
      slug: 'Unsafe Slug',
      category_id: 'category-id',
      photo: 'javascript:alert(1)',
      status: 2,
    });
    const properties = errors.map(({ property }) => property);

    expect(properties).toEqual(
      expect.arrayContaining(['slug', 'photo', 'status']),
    );
  });

  it('validates every nested event detail', () => {
    const errors = validate({
      title: 'Homebuyer workshop',
      slug: 'homebuyer-workshop',
      category_id: 'event-category-id',
      description: 'An event description.',
      details: [
        {
          year_id: 'year-id',
          venue: 'Kapolei Community Center',
          start_date: 'not-a-date',
          end_date: '2026-10-20T12:00:00.000Z',
          status: 3,
        },
      ],
    });
    const serialized = JSON.stringify(errors);

    expect(serialized).toContain('start_date');
    expect(serialized).toContain('status');
  });

  it('accepts an uploaded PDF data URL for tutorial covers', () => {
    const errors = validate({
      title: 'Escrow tutorial',
      slug: 'escrow-tutorial',
      cat_id: 'tutorial-category-id',
      cover_photo: 'data:application/pdf;base64,JVBERi0xLjQ=',
      status: 1,
    });

    expect(errors).toHaveLength(0);
  });
});
