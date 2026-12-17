export const paginationMeta = (
  page: number,
  perPage: number,
  total: number,
) => {
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const from = total === 0 ? null : (page - 1) * perPage + 1;
  const to = total === 0 ? null : Math.min(page * perPage, total);
  return {
    current_page: page,
    last_page: lastPage,
    per_page: perPage,
    from,
    to,
    total,
  };
};
