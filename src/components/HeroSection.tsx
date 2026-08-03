import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import heroImage from "@/assets/hero-family.jpg";

const HeroSection = () => {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-aurora-warm bg-blobs">
      {/* Background image with overlay */}
      <div className="absolute inset-0 z-0">
        <img src={heroImage} alt="Family together" className="w-full h-full object-cover opacity-60 mix-blend-luminosity" />
        <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/60 to-transparent" />
        <div className="absolute inset-0 bg-grid-soft opacity-40" />
      </div>


      <div className="container relative z-10 mx-auto px-4 sm:px-6 pt-24 pb-16">
        <div className="max-w-2xl">
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-[11px] sm:text-sm font-semibold uppercase tracking-widest text-primary mb-3 sm:mb-4"
          >
            Preserve · Connect · Celebrate
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="font-display text-[2.25rem] leading-[1.05] sm:text-5xl md:text-7xl font-bold text-foreground mb-5 sm:mb-6"
          >
            Your Family's{" "}
            <span className="text-gradient-warm">Legacy</span>,{" "}
            Beautifully Told
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-base sm:text-lg md:text-xl text-muted-foreground mb-7 sm:mb-8 max-w-lg"
          >
            Document your family's history, plan events, share stories, and build lasting connections across generations — all in one warm, secure platform.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="flex flex-col sm:flex-row gap-4"
          >
            <Link to="/auth" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto text-base px-8 shadow-warm">
                Start Your Story
              </Button>
            </Link>
            <a href="#features" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full sm:w-auto text-base px-8">
                Explore Features
              </Button>
            </a>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
