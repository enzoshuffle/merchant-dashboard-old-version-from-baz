
import * as React from "react"
import * as TooltipPrimitive from "@radix-ui/react-tooltip"
import { X } from "lucide-react"
import { useIsMobile } from "@/hooks/use-mobile"

import { cn } from "@/lib/utils"

const TooltipProvider = TooltipPrimitive.Provider

const Tooltip = TooltipPrimitive.Root

const TooltipTrigger = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Trigger> & {
    isMobile?: boolean;
  }
>(({ className, isMobile, ...props }, ref) => {
  if (isMobile) {
    return (
      <TooltipPrimitive.Trigger
        ref={ref}
        className={cn("cursor-pointer", className)}
        {...props}
      />
    )
  }
  
  return (
    <TooltipPrimitive.Trigger
      ref={ref}
      className={className}
      {...props}
    />
  )
})
TooltipTrigger.displayName = TooltipPrimitive.Trigger.displayName

const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content> & {
    showCloseButton?: boolean;
    onClose?: () => void;
  }
>(({ className, sideOffset = 4, showCloseButton = false, onClose, children, ...props }, ref) => (
  <TooltipPrimitive.Content
    ref={ref}
    sideOffset={sideOffset}
    className={cn(
      "z-[9999] overflow-hidden rounded-md border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 shadow-lg animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
      "max-w-[280px] sm:max-w-[320px] md:max-w-[400px] break-words",
      className
    )}
    {...props}
  >
    <div className="relative">
      {showCloseButton && onClose && (
        <button
          onClick={onClose}
          className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center"
          aria-label="Close tooltip"
        >
          <X className="h-3 w-3" />
        </button>
      )}
      <div className={showCloseButton ? "pr-4" : ""}>
        {children}
      </div>
    </div>
  </TooltipPrimitive.Content>
))
TooltipContent.displayName = TooltipPrimitive.Content.displayName

// Enhanced tooltip wrapper for mobile-friendly behavior
const ResponsiveTooltip = React.forwardRef<
  HTMLDivElement,
  {
    children: React.ReactNode;
    content: React.ReactNode;
    className?: string;
  }
>(({ children, content, className }, ref) => {
  const isMobile = useIsMobile()
  const [isOpen, setIsOpen] = React.useState(false)

  const handleOpenChange = (open: boolean) => {
    if (isMobile) {
      setIsOpen(open)
    }
  }

  const handleClose = () => {
    setIsOpen(false)
  }

  if (isMobile) {
    return (
      <TooltipProvider>
        <Tooltip open={isOpen} onOpenChange={handleOpenChange}>
          <TooltipTrigger 
            isMobile={true}
            onClick={() => setIsOpen(!isOpen)}
            className={className}
          >
            {children}
          </TooltipTrigger>
          <TooltipContent 
            showCloseButton={true} 
            onClose={handleClose}
            side="bottom"
            align="center"
          >
            {content}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger className={className}>
          {children}
        </TooltipTrigger>
        <TooltipContent>
          {content}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
})
ResponsiveTooltip.displayName = "ResponsiveTooltip"

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider, ResponsiveTooltip }
