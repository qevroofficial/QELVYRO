(function(){
if(matchMedia('(prefers-reduced-motion: reduce)').matches||!window.IntersectionObserver)return;
document.documentElement.classList.add('js');
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.1});
document.querySelectorAll('.rv').forEach(function(el){io.observe(el)});
if(matchMedia('(hover:hover) and (min-width:861px)').matches)document.querySelectorAll('.board,.tile').forEach(function(el){
 el.addEventListener('pointermove',function(e){var r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;el.style.transform='perspective(900px) rotateY('+x*10+'deg) rotateX('+-y*10+'deg)'});
 el.addEventListener('pointerleave',function(){el.style.transform=''});
});
})();
