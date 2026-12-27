export default function version(req,res){
  res.setHeader('Cache-Control','no-store');
  res.json({version:process.env.NEXT_PUBLIC_MOON_BUILD});
}
