import * as React from 'react'
import * as Primitive from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

export const Tabs = Primitive.Root
export const TabsContent = Primitive.Content
export const TabsList = React.forwardRef<
  React.ComponentRef<typeof Primitive.List>, React.ComponentPropsWithoutRef<typeof Primitive.List>
>(({ className, ...props }, ref) => <Primitive.List ref={ref} className={cn('segments', className)} {...props} />)
TabsList.displayName = 'TabsList'

export const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof Primitive.Trigger>, React.ComponentPropsWithoutRef<typeof Primitive.Trigger>
>(({ className, ...props }, ref) => <Primitive.Trigger ref={ref} className={cn('segment', className)} {...props} />)
TabsTrigger.displayName = 'TabsTrigger'
