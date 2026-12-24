// Která verze zrovna běží na webu, čeká na ni kontrola po nasazení
export const dynamic = 'force-static'
export const GET = () => new Response(process.env.VERCEL_GIT_COMMIT_SHA || 'místní')
