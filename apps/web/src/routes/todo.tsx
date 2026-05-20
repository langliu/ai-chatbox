import { useState } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createDb, schema, type D1DatabaseBinding } from '@workspace/db'
import { Button } from '@workspace/ui/components/button'
import { desc, eq } from 'drizzle-orm'
import { Plus, Trash2 } from 'lucide-react'

const getD1 = () => {
  const request = getRequest() as Request & {
    runtime?: {
      cloudflare?: {
        env?: {
          DB?: D1DatabaseBinding
        }
      }
    }
  }
  const d1 = request.runtime?.cloudflare?.env?.DB

  if (!d1) {
    throw new Error('Cloudflare D1 binding `DB` is not available')
  }

  return d1
}

const listTodos = createServerFn({ method: 'GET' }).handler(async () => {
  const db = createDb(getD1())

  return db.select().from(schema.todos).orderBy(desc(schema.todos.createdAt))
})

const createTodo = createServerFn({ method: 'POST' })
  .inputValidator((data: { title: string }) => {
    const title = data.title.trim()

    if (!title) {
      throw new Error('Todo title is required')
    }

    return { title }
  })
  .handler(async ({ data }) => {
    const db = createDb(getD1())

    await db.insert(schema.todos).values({
      title: data.title,
      createdAt: Date.now(),
    })
  })

const deleteTodo = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: number }) => {
    if (!Number.isInteger(data.id) || data.id < 1) {
      throw new Error('Todo id is invalid')
    }

    return data
  })
  .handler(async ({ data }) => {
    const db = createDb(getD1())

    await db.delete(schema.todos).where(eq(schema.todos.id, data.id))
  })

export const Route = createFileRoute('/todo')({
  loader: () => listTodos(),
  component: TodoPage,
})

function TodoPage() {
  const todos = Route.useLoaderData()
  const router = useRouter()
  const createTodoFn = useServerFn(createTodo)
  const deleteTodoFn = useServerFn(deleteTodo)
  const [title, setTitle] = useState('')
  const [pendingId, setPendingId] = useState<number | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <main className='min-h-svh bg-neutral-50 px-4 py-8 text-neutral-950 sm:px-6 lg:px-8'>
      <div className='mx-auto flex w-full max-w-3xl flex-col gap-6'>
        <header className='flex flex-col gap-2'>
          <p className='text-sm font-medium text-neutral-500'>D1 local database</p>
          <h1 className='text-3xl font-semibold tracking-normal'>Todo List</h1>
        </header>

        <form
          className='flex gap-2'
          onSubmit={async (event) => {
            event.preventDefault()
            setError(null)
            setIsCreating(true)

            try {
              await createTodoFn({ data: { title } })
              setTitle('')
              await router.invalidate()
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : 'Create todo failed')
            } finally {
              setIsCreating(false)
            }
          }}
        >
          <input
            aria-label='Todo title'
            className='h-10 min-w-0 flex-1 rounded-md border border-neutral-300 bg-white px-3 text-sm outline-none transition focus:border-neutral-950 focus:ring-2 focus:ring-neutral-950/10'
            maxLength={120}
            name='title'
            placeholder='Add a todo'
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Button className='h-10 gap-2' disabled={isCreating} type='submit'>
            <Plus className='size-4' />
            Add
          </Button>
        </form>

        {error ? <p className='text-sm text-red-600'>{error}</p> : null}

        <section className='overflow-hidden rounded-lg border border-neutral-200 bg-white'>
          {todos.length > 0 ? (
            <ul className='divide-y divide-neutral-200'>
              {todos.map((todo) => (
                <li
                  className='flex items-center justify-between gap-4 px-4 py-3'
                  key={todo.id}
                >
                  <div className='min-w-0'>
                    <p className='truncate text-sm font-medium'>{todo.title}</p>
                    <p className='mt-1 text-xs text-neutral-500'>
                      {new Intl.DateTimeFormat('zh-CN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(todo.createdAt)}
                    </p>
                  </div>
                  <Button
                    aria-label={`Delete ${todo.title}`}
                    className='size-9 shrink-0'
                    disabled={pendingId === todo.id}
                    size='icon'
                    type='button'
                    variant='ghost'
                    onClick={async () => {
                      setError(null)
                      setPendingId(todo.id)

                      try {
                        await deleteTodoFn({ data: { id: todo.id } })
                        await router.invalidate()
                      } catch (cause) {
                        setError(
                          cause instanceof Error
                            ? cause.message
                            : 'Delete todo failed',
                        )
                      } finally {
                        setPendingId(null)
                      }
                    }}
                  >
                    <Trash2 className='size-4' />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className='px-4 py-8 text-center text-sm text-neutral-500'>
              No todos yet
            </p>
          )}
        </section>
      </div>
    </main>
  )
}
